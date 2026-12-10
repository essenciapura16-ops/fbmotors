/**
 * Importa para o banco LOCAL de desenvolvimento o estoque coletado do site atual
 * (www.fbmotorssc.com.br, plataforma SIG Veículos) em .data/estoque-site-atual.json.
 *
 * - Só roda sem DATABASE_URL (nunca em produção).
 * - Baixa cada foto de litoralcar.com.br, valida e RECODIFICA com sharp (mesma regra do
 *   upload do painel: WebP, máx. 1600x1200, sem metadados) e salva em .data/uploads.
 * - Apaga os veículos de demonstração antes de importar.
 *
 *   npm run db:import-site-atual
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { connect, schema } from "./db.ts";

if (process.env.DATABASE_URL || process.env.DATABASE_URL_MIGRATIONS) {
  console.error("Este import só roda no banco local de desenvolvimento. Abortado.");
  process.exit(1);
}

type Item = {
  id: string; marca: string; modelo: string; versao: string; ano: string; km: string; price: string;
  motor: string; comb: string; cambio: string; cor: string; carroceria: string; fotos: string[];
};

const PHOTO_BASE = "https://litoralcar.com.br/foto-resize-site/X/";
const MOTO = new Set(["Street", "Dual Purpose", "Esportiva"]);
const FEATURED = new Set(["1450653", "1451903", "1445951", "1449758", "1443572", "1446419"]);
const UPLOADS = path.resolve(".data", "uploads");
mkdirSync(UPLOADS, { recursive: true });

const items: Item[] = JSON.parse(readFileSync(path.resolve(".data", "estoque-site-atual.json"), "utf8"));

const title = (s: string) =>
  s.toLowerCase().replace(/(^|[\s(/-])([a-zà-ú])/g, (_m, p, c) => p + c.toUpperCase())
    .replace(/\b(Tsi|Td|Tb|Ltz|Lt|Gls|Hse|Xlt|Xli|Rs|Abs|Cv|Fwd|Ti|Gs|Hp|Es|Phev\d*|Cl|Mi|Ex|Se|Ivct|Tivct)\b/gi, (m) => m.toUpperCase())
    .replace(/\b4x4\b/gi, "4x4").replace(/\b4x2\b/gi, "4x2");

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

async function fetchPhoto(rel: string): Promise<{ data: Buffer; width: number; height: number } | null> {
  if (!/^\d+\/2519\/[a-z0-9.\-]+\.webp$/.test(rel)) return null; // só caminhos esperados
  try {
    const res = await fetch(PHOTO_BASE + rel, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) return null;
    // várias fotos da SIG vêm com faixas pretas (letterbox): recorta antes de recodificar
    const trimmed = await sharp(buf, { limitInputPixels: 40_000_000, failOn: "error" })
      .trim({ background: "#000000", threshold: 18 })
      .toBuffer()
      .catch(() => buf);
    const { data, info } = await sharp(trimmed, { limitInputPixels: 40_000_000, failOn: "error" })
      .rotate()
      .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

const conn = await connect();
await conn.migrate();
// só roda no PGlite local (verificado acima); tipo explícito evita a união de drivers
const db = conn.db as unknown as import("drizzle-orm/pglite").PgliteDatabase<typeof schema>;
await db.delete(schema.vehicles); // remove os de demonstração (fotos em cascata no banco)

const used = new Set<string>();
let photosOk = 0, photosFail = 0;
for (const [i, it] of items.entries()) {
  const year = Number(it.ano);
  const price = Math.round(Number(it.price.replace(/\./g, "").replace(",", ".")) * 100);
  const km = Number(it.km.replace(/\./g, ""));
  const version = title(it.versao);
  let slug = slugify(`${it.marca} ${it.modelo} ${version} ${year}`) || `veiculo-${it.id}`;
  while (used.has(slug)) slug += "-2";
  used.add(slug);

  const details = [it.motor && `motor ${it.motor}`, it.carroceria && it.carroceria.toLowerCase(), it.cor && `cor ${it.cor.toLowerCase()}`].filter(Boolean).join(", ");
  const [row] = await db.insert(schema.vehicles).values({
    slug,
    type: MOTO.has(it.carroceria) ? "moto" : "carro",
    brand: it.marca,
    model: it.modelo,
    version,
    yearFab: year,
    yearModel: year,
    km,
    priceCents: price,
    fuel: it.comb === "Bi-Combustível" ? "Flex" : it.comb === "Gasolina/Elétrico" ? "Híbrido" : it.comb,
    transmission: MOTO.has(it.carroceria) ? "" : it.cambio === "Cambio Auto" ? "Automático" : "Manual",
    color: it.cor,
    description: `${it.marca} ${it.modelo} ${year}${details ? ` – ${details}` : ""}. Consulte nossa equipe para mais detalhes, histórico e condições de pagamento.`,
    features: [],
    status: "disponivel",
    published: true,
    featured: FEATURED.has(it.id),
    createdAt: new Date(Date.now() - i * 60_000),
  }).returning({ id: schema.vehicles.id });

  for (const [pos, rel] of it.fotos.entries()) {
    const img = await fetchPhoto(rel);
    if (!img) { photosFail++; continue; }
    const name = `${randomUUID()}.webp`;
    writeFileSync(path.join(UPLOADS, name), img.data);
    const thumb = await sharp(img.data).resize({ width: 640, height: 480, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    writeFileSync(path.join(UPLOADS, name.replace(/\.webp$/, "-t.webp")), thumb);
    await db.insert(schema.vehiclePhotos).values({
      vehicleId: row.id, url: `/api/media/${name}`, storageKey: name, position: pos, width: img.width, height: img.height,
    });
    photosOk++;
  }
  process.stdout.write(`\r${i + 1}/${items.length} veículos · ${photosOk} fotos`);
}
await conn.close();
console.log(`\nConcluído: ${items.length} veículos, ${photosOk} fotos importadas, ${photosFail} falharam.`);

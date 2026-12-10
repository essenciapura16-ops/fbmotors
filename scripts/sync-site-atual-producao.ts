/**
 * Sincroniza o estoque de PRODUÇÃO com uma coleta do site atual (www.fbmotorssc.com.br).
 *
 *   node --experimental-strip-types scripts/sync-site-atual-producao.ts .data/sync-site-atual-AAAA-MM-DD.json [--aplicar]
 *
 * Sem --aplicar só mostra o que mudaria. Com --aplicar:
 * - veículos que saíram do site atual viram "vendido" (somem do site público, mas ficam no
 *   painel – dá para desfazer pelo painel);
 * - preço e km dos que continuam são atualizados quando mudaram;
 * - fotos novas de veículos que estavam sem foto são adicionadas;
 * - veículos novos são cadastrados com as fotos (recodificadas em WebP, sem metadados, no Blob).
 * O vínculo com o site atual é feito pelo código do anúncio (.data/estoque-site-atual.json).
 */
import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { put } from "@vercel/blob";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import sharp from "sharp";
import * as schema from "../src/db/schema.ts";

type Item = {
  id: string; marca: string; modelo: string; versao: string; ano: string; km: string; price: string;
  motor: string; comb: string; cambio: string; cor: string; carroceria: string; fotos: string[];
};
type Sync = { atuais: Record<string, { price: string; km: string }>; fotosNovas: Record<string, string[]>; novos: Item[] };

const [file, flag] = process.argv.slice(2);
const apply = flag === "--aplicar";
const url = process.env.DATABASE_URL_MIGRATIONS || process.env.DATABASE_URL;
const token = process.env.BLOB_READ_WRITE_TOKEN;
if (!file || !url || !token) {
  console.error("Uso: ... sync-site-atual-producao.ts <arquivo.json> [--aplicar]  (com DATABASE_URL e BLOB_READ_WRITE_TOKEN de produção)");
  process.exit(1);
}

const PHOTO_BASE = "https://litoralcar.com.br/foto-resize-site/X/";
const MOTO = new Set(["Street", "Dual Purpose", "Esportiva"]);
const title = (s: string) =>
  s.toLowerCase().replace(/(^|[\s(/-])([a-zà-ú])/g, (_m, p, c) => p + c.toUpperCase())
    .replace(/\b(Tsi|Td|Tb|Ltz|Lt|Gls|Hse|Xlt|Xli|Rs|Abs|Cv|Fwd|Ti|Gs|Hp|Es|Phev\d*|Cl|Mi|Ex|Se|Ivct|Tivct|Hgt)\b/gi, (m) => m.toUpperCase())
    .replace(/\b4x4\b/gi, "4x4").replace(/\b4x2\b/gi, "4x2");
const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const cents = (p: string) => Math.round(Number(p.replace(/\./g, "").replace(",", ".")) * 100);
const kmNum = (k: string) => Number(k.replace(/\./g, ""));

async function fetchPhoto(rel: string) {
  if (!/^\d+\/2519\/[a-z0-9.\-]+\.webp$/.test(rel)) return null;
  try {
    const res = await fetch(PHOTO_BASE + rel, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) return null;
    const trimmed = await sharp(buf, { limitInputPixels: 40_000_000, failOn: "error" })
      .trim({ background: "#000000", threshold: 18 }).toBuffer().catch(() => buf);
    const { data, info } = await sharp(trimmed, { limitInputPixels: 40_000_000, failOn: "error" })
      .rotate().resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const thumb = await sharp(data).resize({ width: 640, height: 480, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    return { data, thumb, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

async function uploadPhotos(rels: string[]) {
  const out: { url: string; width: number; height: number }[] = [];
  for (const rel of rels) {
    const img = await fetchPhoto(rel);
    if (!img) continue;
    const name = randomUUID();
    const opts = { access: "public" as const, contentType: "image/webp", token, addRandomSuffix: false, cacheControlMaxAge: 31_536_000 };
    const main = await put(`veiculos/${name}.webp`, img.data, opts);
    await put(`veiculos/${name}-t.webp`, img.thumb, opts);
    out.push({ url: main.url, width: img.width, height: img.height });
  }
  return out;
}

const sync: Sync = JSON.parse(readFileSync(path.resolve(file), "utf8"));
const base: Item[] = JSON.parse(readFileSync(path.resolve(".data", "estoque-site-atual.json"), "utf8"));

// mesmo cálculo de slug da importação original (mesma ordem, mesmo desempate)
const used = new Set<string>();
const slugOf = new Map<string, string>();
const saved: Record<string, string> = (() => {
  try { return JSON.parse(readFileSync(path.resolve(".data", "slugs-producao.json"), "utf8")); } catch { return {}; }
})();
for (const it of base) {
  if (saved[it.id]) { slugOf.set(it.id, saved[it.id]); used.add(saved[it.id]); continue; }
  let slug = slugify(`${it.marca} ${it.modelo} ${title(it.versao)} ${Number(it.ano)}`) || `veiculo-${it.id}`;
  while (used.has(slug)) slug += "-2";
  used.add(slug);
  slugOf.set(it.id, slug);
}

const client = postgres(url, { max: 1, prepare: false, ssl: "require" });
const db = drizzle(client, { schema });
const v = schema.vehicles;
const log: string[] = [];

try {
  // 1. saíram do site atual → vendido
  for (const it of base) {
    if (sync.atuais[it.id]) continue;
    const slug = slugOf.get(it.id)!;
    const [row] = await db.select().from(v).where(eq(v.slug, slug)).limit(1);
    if (!row || row.status === "vendido") continue;
    log.push(`SAIU     ${it.marca} ${it.modelo} ${it.ano} (${slug}) → marcado como vendido`);
    if (apply) await db.update(v).set({ status: "vendido", updatedAt: new Date() }).where(eq(v.id, row.id));
  }

  // 2. continuam: preço/km e fotos novas
  for (const it of base) {
    const now = sync.atuais[it.id];
    if (!now) continue;
    const slug = slugOf.get(it.id)!;
    const [row] = await db.select().from(v).where(eq(v.slug, slug)).limit(1);
    if (!row) { log.push(`AVISO    ${slug} não encontrado em produção`); continue; }
    const price = cents(now.price), km = kmNum(now.km);
    if (row.priceCents !== price || row.km !== km) {
      log.push(`ALTERADO ${it.marca} ${it.modelo} ${it.ano}: ${row.priceCents! / 100} → ${price / 100}, ${row.km} km → ${km} km`);
      if (apply) await db.update(v).set({ priceCents: price, km, updatedAt: new Date() }).where(eq(v.id, row.id));
    }
    const extra = sync.fotosNovas[it.id];
    if (extra?.length) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.vehiclePhotos).where(eq(schema.vehiclePhotos.vehicleId, row.id));
      if (n === 0) {
        log.push(`FOTOS    ${it.marca} ${it.modelo} ${it.ano}: +${extra.length} fotos`);
        if (apply) {
          const ups = await uploadPhotos(extra);
          if (ups.length) await db.insert(schema.vehiclePhotos).values(ups.map((u, i) => ({ vehicleId: row.id, url: u.url, storageKey: u.url, position: i, width: u.width, height: u.height })));
        }
      }
    }
  }

  // 3. novos
  const novosSlugs: Record<string, string> = {};
  for (const it of sync.novos) {
    if (base.some((b) => b.id === it.id)) continue; // já cadastrado numa sincronização anterior
    const year = Number(it.ano);
    const version = title(it.versao);
    let slug = slugify(`${it.marca} ${it.modelo} ${version} ${year}`) || `veiculo-${it.id}`;
    for (;;) {
      const [taken] = await db.select({ id: v.id }).from(v).where(eq(v.slug, slug)).limit(1);
      if (!taken) break;
      slug += "-2";
    }
    novosSlugs[it.id] = slug;
    log.push(`NOVO     ${it.marca} ${it.modelo} ${version} ${year} – R$ ${it.price} (${it.fotos.length} fotos) → ${slug}`);
    if (!apply) continue;
    const ups = await uploadPhotos(it.fotos);
    const moto = MOTO.has(it.carroceria);
    const details = [it.motor && `motor ${it.motor}`, it.carroceria && it.carroceria.toLowerCase(), it.cor && `cor ${it.cor.toLowerCase()}`].filter(Boolean).join(", ");
    await db.transaction(async (tx) => {
      const [row] = await tx.insert(v).values({
        slug, type: moto ? "moto" : "carro", brand: it.marca, model: it.modelo, version, yearFab: year, yearModel: year,
        km: kmNum(it.km), priceCents: cents(it.price),
        fuel: it.comb === "Bi-Combustível" ? "Flex" : it.comb === "Gasolina/Elétrico" ? "Híbrido" : it.comb,
        transmission: moto ? "" : it.cambio === "Cambio Auto" ? "Automático" : "Manual",
        color: it.cor,
        description: `${it.marca} ${it.modelo} ${year}${details ? ` – ${details}` : ""}. Consulte nossa equipe para mais detalhes, histórico e condições de pagamento.`,
        features: [], status: "disponivel", published: true, featured: false,
      }).returning({ id: v.id });
      if (ups.length) await tx.insert(schema.vehiclePhotos).values(ups.map((u, i) => ({ vehicleId: row.id, url: u.url, storageKey: u.url, position: i, width: u.width, height: u.height })));
    });
  }

  // a base passa a incluir os novos, para a próxima sincronização reconhecê-los pelo código
  if (apply && sync.novos.length) {
    const merged = [...base, ...sync.novos.filter((n) => !base.some((b) => b.id === n.id))];
    writeFileSync(path.resolve(".data", "estoque-site-atual.json"), JSON.stringify(merged));
    const map = Object.fromEntries([...slugOf, ...Object.entries(novosSlugs)]);
    writeFileSync(path.resolve(".data", "slugs-producao.json"), JSON.stringify(map, null, 1));
  }
  console.log(log.join("\n") || "Nada mudou.");
  console.log(apply ? "\nAlterações aplicadas." : "\n(simulação – rode com --aplicar para gravar)");
} finally {
  await client.end();
}

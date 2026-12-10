/**
 * Baixa UMA vez os logos das marcas (os mesmos usados no site atual, plataforma SIG/Litoral Car)
 * e salva em public/marcas/<slug>.webp, para o site servir os arquivos ele mesmo
 * (sem requisições a terceiros a cada visita e sem liberar outro domínio na CSP).
 * Cada arquivo é validado e recodificado com sharp (descarta qualquer conteúdo embutido).
 *
 *   npm run brands:fetch -- "Jeep" "Land Rover" ...   (sem argumentos: lista padrão)
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DEFAULT = [
  "BMW", "Chevrolet", "Fiat", "Ford", "GWM", "Honda", "Hyundai", "Jeep", "Kia", "Land Rover",
  "Mercedes-Benz", "Mitsubishi", "Porsche", "Renault", "Subaru", "Toyota", "Volkswagen", "Volvo", "Yamaha",
];
const brands = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;

export const brandSlug = (b: string) =>
  b.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const out = path.resolve("public", "marcas");
mkdirSync(out, { recursive: true });

for (const brand of brands) {
  const slug = brandSlug(brand);
  const url = `https://www.litoralcar.com.br/marcaswebapp/logo-${slug}.webp`;
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 2 * 1024 * 1024) throw new Error("arquivo grande demais");
    const img = await sharp(buf, { limitInputPixels: 10_000_000, failOn: "error" })
      .trim({ threshold: 4 })
      .resize({ width: 240, height: 120, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90, alphaQuality: 100 })
      .toBuffer({ resolveWithObject: true });
    writeFileSync(path.join(out, `${slug}.webp`), img.data);
    console.log(`ok    ${brand.padEnd(14)} ${img.info.width}x${img.info.height}  ${img.data.length} bytes`);
  } catch (e) {
    console.log(`falha ${brand.padEnd(14)} ${(e as Error).message} (será exibido só o nome)`);
  }
}

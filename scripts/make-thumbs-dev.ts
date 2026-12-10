/**
 * Gera as miniaturas ("-t.webp") das fotos já existentes no armazenamento LOCAL de desenvolvimento.
 * (Fotos novas enviadas pelo painel já ganham a miniatura automaticamente.)
 *   npm run media:thumbs-dev
 */
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const dir = path.resolve(".data", "uploads");
const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^[0-9a-f-]{36}\.webp$/.test(f)) : [];
let made = 0;
for (const f of files) {
  const out = path.join(dir, f.replace(/\.webp$/, "-t.webp"));
  if (existsSync(out)) continue;
  await sharp(path.join(dir, f)).resize({ width: 640, height: 480, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toFile(out);
  made++;
}
console.log(`${made} miniaturas criadas (${files.length} fotos).`);

/**
 * Copia o estoque do banco local (PGlite em .data/pglite + fotos em .data/uploads)
 * para o banco de produção (DATABASE_URL_MIGRATIONS ou DATABASE_URL) e o Vercel Blob.
 *
 * Uso único, rodado pela linha de comando com as variáveis de produção carregadas.
 * Pode ser repetido: veículos cujo slug já existe em produção são pulados.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { put } from "@vercel/blob";
import { asc, eq } from "drizzle-orm";
import { drizzle as drizzleLite } from "drizzle-orm/pglite";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema.ts";

const url = process.env.DATABASE_URL_MIGRATIONS || process.env.DATABASE_URL;
const token = process.env.BLOB_READ_WRITE_TOKEN;
if (!url || !token) {
  console.error("Faltam DATABASE_URL e/ou BLOB_READ_WRITE_TOKEN de produção.");
  process.exit(1);
}

const LOCAL_NAME = /^[0-9a-f-]{36}\.webp$/;
const uploads = path.resolve(".data", "uploads");

const liteClient = new PGlite(path.resolve(".data", "pglite"));
const local = drizzleLite(liteClient, { schema });
const pgClient = postgres(url, { max: 1, prepare: false, ssl: "require" });
const prod = drizzlePg(pgClient, { schema });

async function upload(name: string): Promise<string> {
  const data = await readFile(path.join(uploads, name));
  const blob = await put(`veiculos/${name}`, data, {
    access: "public",
    contentType: "image/webp",
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return blob.url;
}

let copied = 0;
let skipped = 0;
let photos = 0;
try {
  const list = await local.select().from(schema.vehicles).orderBy(asc(schema.vehicles.id));
  for (const v of list) {
    const [exists] = await prod
      .select({ id: schema.vehicles.id })
      .from(schema.vehicles)
      .where(eq(schema.vehicles.slug, v.slug))
      .limit(1);
    if (exists) {
      skipped++;
      continue;
    }
    const localPhotos = await local
      .select()
      .from(schema.vehiclePhotos)
      .where(eq(schema.vehiclePhotos.vehicleId, v.id))
      .orderBy(asc(schema.vehiclePhotos.position));

    // envia as fotos antes de gravar o veículo (se falhar, nada fica pela metade no banco)
    const uploaded: { url: string; position: number; width: number; height: number }[] = [];
    for (const p of localPhotos) {
      if (!LOCAL_NAME.test(p.storageKey)) continue;
      const mainUrl = await upload(p.storageKey);
      await upload(p.storageKey.replace(/\.webp$/, "-t.webp"));
      uploaded.push({ url: mainUrl, position: p.position, width: p.width, height: p.height });
    }

    const { id: _id, ...data } = v;
    await prod.transaction(async (tx) => {
      const [row] = await tx.insert(schema.vehicles).values(data).returning({ id: schema.vehicles.id });
      if (uploaded.length) {
        await tx.insert(schema.vehiclePhotos).values(
          uploaded.map((u) => ({ vehicleId: row.id, url: u.url, storageKey: u.url, position: u.position, width: u.width, height: u.height })),
        );
      }
    });
    copied++;
    photos += uploaded.length;
    console.log(`ok  ${v.slug} (${uploaded.length} fotos)`);
  }
  console.log(`\nCopiados: ${copied} veículos, ${photos} fotos. Já existiam: ${skipped}.`);
} finally {
  await pgClient.end();
  await liteClient.close();
}

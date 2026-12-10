/**
 * Conexão usada pelos scripts de linha de comando (fora do Next).
 * Usa DATABASE_URL_MIGRATIONS (dono do schema) quando existir; senão DATABASE_URL;
 * sem nenhuma das duas, usa o banco local de desenvolvimento (PGlite em .data/pglite).
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as schema from "../src/db/schema.ts";

export async function connect() {
  const url = process.env.DATABASE_URL_MIGRATIONS || process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, { max: 1, prepare: false, ssl: url.includes("localhost") ? undefined : "require" });
    const db = drizzle(client, { schema });
    return {
      db,
      migrate: () => migrate(db, { migrationsFolder: path.resolve("drizzle") }),
      close: () => client.end(),
      label: "Postgres remoto",
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  mkdirSync(path.resolve(".data"), { recursive: true });
  const client = new PGlite(path.resolve(".data", "pglite"));
  const db = drizzle(client, { schema });
  return {
    db,
    migrate: () => migrate(db, { migrationsFolder: path.resolve("drizzle") }),
    close: () => client.close(),
    label: "PGlite local (.data/pglite)",
  };
}

export { schema };

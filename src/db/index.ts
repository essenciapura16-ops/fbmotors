import "server-only";
import path from "node:path";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "@/lib/env";
import * as schema from "./schema";

/**
 * Acesso ao banco SEMPRE via Drizzle ORM: todas as consultas são parametrizadas,
 * o que impede SQL Injection. Não use sql.raw() com dados vindos do usuário.
 *
 * - Produção: Postgres via DATABASE_URL (usuário com privilégio mínimo).
 * - Desenvolvimento sem DATABASE_URL: PGlite (Postgres embutido) em .data/pglite,
 *   com as migrações aplicadas automaticamente.
 */
type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

const globalForDb = globalThis as unknown as { __fbDb?: Promise<DB> };

async function create(): Promise<DB> {
  const url = env.databaseUrl;
  if (url) {
    const { default: postgres } = await import("postgres");
    const client = postgres(url, {
      max: 3,
      prepare: false, // compatível com poolers (PgBouncer/Neon)
      ssl: env.isProd ? "require" : undefined,
      idle_timeout: 20,
      connect_timeout: 10,
    });
    return drizzlePg(client, { schema }) as unknown as DB;
  }
  if (env.isProd) throw new Error("DATABASE_URL ausente em produção");

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle: drizzleLite } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { mkdir } = await import("node:fs/promises");
  await mkdir(path.join(process.cwd(), ".data"), { recursive: true });
  const client = new PGlite(path.join(process.cwd(), ".data", "pglite"));
  const db = drizzleLite(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as DB;
}

export function getDb(): Promise<DB> {
  globalForDb.__fbDb ??= create();
  return globalForDb.__fbDb;
}

export { schema };

import "server-only";
import { lt, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";

/**
 * Rate limit de janela fixa guardado no banco – funciona entre várias instâncias
 * serverless (memória local não seria compartilhada). Operação atômica via UPSERT.
 */
export async function hit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number; retryAfter: number }> {
  const db = await getDb();
  const resetAt = new Date(Date.now() + windowSeconds * 1000);
  const t = schema.rateLimits;
  const [row] = await db
    .insert(t)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: t.key,
      set: {
        count: sql`case when ${t.resetAt} < now() then 1 else ${t.count} + 1 end`,
        resetAt: sql`case when ${t.resetAt} < now() then ${resetAt.toISOString()}::timestamptz else ${t.resetAt} end`,
      },
    })
    .returning({ count: t.count, resetAt: t.resetAt });

  const retryAfter = Math.max(0, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000));
  return { allowed: row.count <= limit, remaining: Math.max(0, limit - row.count), retryAfter };
}

export async function clearLimit(key: string): Promise<void> {
  const db = await getDb();
  await db.delete(schema.rateLimits).where(sql`${schema.rateLimits.key} = ${key}`);
}

/** Limpeza oportunista de chaves expiradas. */
export async function purgeExpiredLimits(): Promise<void> {
  const db = await getDb();
  await db.delete(schema.rateLimits).where(lt(schema.rateLimits.resetAt, new Date()));
}

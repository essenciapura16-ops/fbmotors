import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, lt, ne, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { env } from "@/lib/env";

/**
 * Sessões do painel administrativo.
 * - Token aleatório de 256 bits no cookie; no banco fica só o SHA-256 dele.
 * - Cookie: HttpOnly, Secure (produção), SameSite=Strict, prefixo __Host- (produção).
 * - Expiração absoluta de 8 h e por inatividade de 60 min.
 * - Token CSRF por sessão, verificado em toda ação que altera dados.
 */
export const SESSION_COOKIE = env.isProd ? "__Host-fbm_session" : "fbm_session";
const ABSOLUTE_TTL_MS = 8 * 60 * 60 * 1000;
const IDLE_TTL_MS = 60 * 60 * 1000;
const TOUCH_EVERY_MS = 5 * 60 * 1000;

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export type AdminSession = {
  user: { id: number; name: string; email: string; role: "admin" | "vendedor" };
  csrfToken: string;
  idHash: string;
};

export async function createSession(userId: number): Promise<void> {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + ABSOLUTE_TTL_MS);
  await db.insert(schema.sessions).values({
    idHash: sha256(token),
    userId,
    csrfToken: randomBytes(32).toString("base64url"),
    expiresAt,
  });
  // limpeza oportunista de sessões vencidas
  await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, new Date()));

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: "strict",
    path: "/",
    expires: expiresAt,
    priority: "high",
  });
}

export const getSession = cache(async (): Promise<AdminSession | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;

  const db = await getDb();
  const idHash = sha256(token);
  const [row] = await db
    .select({
      idHash: schema.sessions.idHash,
      csrfToken: schema.sessions.csrfToken,
      expiresAt: schema.sessions.expiresAt,
      lastSeenAt: schema.sessions.lastSeenAt,
      createdAt: schema.sessions.createdAt,
      userId: schema.adminUsers.id,
      name: schema.adminUsers.name,
      email: schema.adminUsers.email,
      role: schema.adminUsers.role,
      active: schema.adminUsers.active,
      passwordChangedAt: schema.adminUsers.passwordChangedAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.adminUsers, eq(schema.sessions.userId, schema.adminUsers.id))
    .where(eq(schema.sessions.idHash, idHash))
    .limit(1);

  if (!row) return null;
  const now = Date.now();
  const expired =
    !row.active ||
    row.expiresAt.getTime() <= now ||
    now - row.lastSeenAt.getTime() > IDLE_TTL_MS ||
    row.createdAt.getTime() < row.passwordChangedAt.getTime() - 1000;
  if (expired) {
    await db.delete(schema.sessions).where(eq(schema.sessions.idHash, idHash));
    return null;
  }
  if (now - row.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(schema.sessions.idHash, idHash));
  }
  return {
    user: { id: row.userId, name: row.name, email: row.email, role: row.role },
    csrfToken: row.csrfToken,
    idHash: row.idHash,
  };
});

/** Use no início de TODA página e ação do painel. Não confie só no proxy/middleware. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect("/painel/login");
  return session;
}

/** Páginas só do administrador (dinheiro, usuários, relatórios). */
export async function requireManager(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (session.user.role !== "admin") redirect("/painel");
  return session;
}

export function csrfMatches(session: AdminSession, provided: unknown): boolean {
  if (typeof provided !== "string" || provided.length === 0 || provided.length > 100) return false;
  const a = Buffer.from(session.csrfToken);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.idHash, sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}

/** Encerra todas as sessões do usuário, exceto (opcionalmente) a atual. */
export async function destroyOtherSessions(userId: number, keepIdHash?: string): Promise<void> {
  const db = await getDb();
  await db
    .delete(schema.sessions)
    .where(
      keepIdHash
        ? and(eq(schema.sessions.userId, userId), ne(schema.sessions.idHash, keepIdHash))
        : or(eq(schema.sessions.userId, userId)),
    );
}

export async function audit(userId: number | null, action: string, target = ""): Promise<void> {
  const db = await getDb();
  await db.insert(schema.auditLog).values({ userId, action, target: target.slice(0, 200) });
}

import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/lib/env";

/**
 * IP do cliente. Na Vercel, x-forwarded-for é definido pela própria plataforma
 * (o valor enviado pelo cliente é sobrescrito), então o primeiro item é confiável.
 * Em outras hospedagens, ajuste conforme o proxy reverso utilizado.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return xff || h.get("x-real-ip") || "unknown";
}

/** HMAC do IP: permite limitar requisições sem armazenar o IP (LGPD – minimização). */
export function hashKey(value: string): string {
  return createHmac("sha256", env.rateLimitSecret).update(value).digest("base64url").slice(0, 32);
}

/**
 * Proteção CSRF de defesa em profundidade: rejeita requisições que alteram dados
 * vindas de outra origem. Complementa SameSite=Strict e o token CSRF da sessão.
 */
export async function assertSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) throw new SecurityError("origin");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new SecurityError("origin");
  }
  if (originHost !== host) throw new SecurityError("origin");
}

export class SecurityError extends Error {
  constructor(public reason: string) {
    super("Requisição bloqueada");
  }
}

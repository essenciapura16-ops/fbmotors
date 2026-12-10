/**
 * Hash de senhas com Argon2id (padrão da @node-rs/argon2), parâmetros mínimos da OWASP:
 * 19 MiB de memória, 2 iterações, paralelismo 1.
 * Arquivo sem "server-only" porque também é usado pelo script scripts/create-admin.ts.
 */
import { hash, verify } from "@node-rs/argon2";

const OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/** Regras de senha do painel. Retorna a mensagem de erro ou null. */
export function passwordProblem(password: string, email?: string): string | null {
  if (password.length < PASSWORD_MIN) return `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
  if (password.length > PASSWORD_MAX) return `A senha pode ter no máximo ${PASSWORD_MAX} caracteres.`;
  if (new Set(password).size < 6) return "A senha é muito repetitiva.";
  const lower = password.toLowerCase();
  if (email && lower.includes(email.toLowerCase().split("@")[0])) return "A senha não pode conter o e-mail.";
  if (/(fbmotors|fb motors|senha|password|123456|qwerty)/.test(lower)) return "A senha é fácil de adivinhar.";
  return null;
}

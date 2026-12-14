import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { csrfMatches, getSession, type AdminSession } from "@/lib/auth";
import { log } from "@/lib/log";
import { hit } from "@/lib/rate-limit";
import { assertSameOrigin, SecurityError } from "@/lib/request";

export type FormState = { error?: string; ok?: string; email?: string; secret?: string; id?: number } | undefined;
export const GENERIC = "Não foi possível concluir a operação. Tente novamente.";

/** Guarda comum de toda ação administrativa: origem, sessão, CSRF, limite de requisições e papel. */
export async function guard(formData: FormData, managerOnly = false): Promise<AdminSession> {
  await assertSameOrigin();
  const session = await getSession();
  if (!session) redirect("/painel/login");
  if (!csrfMatches(session, formData.get("csrf"))) throw new SecurityError("csrf");
  const rl = await hit(`admin:user:${session.user.id}`, 120, 60);
  if (!rl.allowed) throw new SecurityError("rate");
  if (managerOnly && session.user.role !== "admin") throw new SecurityError("role");
  return session;
}

export function failure(event: string, err: unknown): FormState {
  unstable_rethrow(err); // deixa redirect()/notFound() do Next seguirem normalmente
  if (err instanceof SecurityError) {
    log.warn("security.blocked", { event, reason: err.reason });
    if (err.reason === "rate") return { error: "Muitas requisições. Aguarde um minuto." };
    if (err.reason === "role") return { error: "Só o administrador pode fazer isso." };
    return { error: "Requisição inválida. Recarregue a página." };
  }
  log.error(event, { err });
  return { error: GENERIC };
}

/** Código do erro do Postgres, mesmo quando o ORM o embrulha. */
export function pgCode(err: unknown): string | undefined {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

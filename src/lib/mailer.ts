import "server-only";
import { env } from "@/lib/env";
import { log } from "@/lib/log";

/**
 * Envio de e-mail pela API da Resend (HTTPS, chave só no servidor).
 * Sem configuração:
 *  - desenvolvimento: não envia; registra no log apenas que haveria um envio (sem os dados);
 *  - produção: retorna "unconfigured" e o formulário mostra erro genérico.
 */
export type MailResult = "sent" | "dev-skipped" | "unconfigured" | "failed";

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendMail(opts: { subject: string; html: string; text: string; replyTo?: string }): Promise<MailResult> {
  const { apiKey, from, to } = env.email;
  if (!apiKey || !from || to.length === 0) {
    if (!env.isProd) {
      log.info("mail.dev_skipped", { subject: "simulação de financiamento", configured: false });
      return "dev-skipped";
    }
    log.error("mail.unconfigured", {});
    return "unconfigured";
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to,
        subject: opts.subject.replace(/[\r\n]+/g, " ").slice(0, 150),
        html: opts.html,
        text: opts.text,
        reply_to: opts.replyTo,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      log.error("mail.failed", { status: res.status });
      return "failed";
    }
    return "sent";
  } catch (err) {
    log.error("mail.failed", { err });
    return "failed";
  }
}

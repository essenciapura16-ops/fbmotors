"use server";

import { formatPrice } from "@/lib/format";
import { log } from "@/lib/log";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { hit } from "@/lib/rate-limit";
import { assertSameOrigin, clientIp, hashKey, SecurityError } from "@/lib/request";
import { financingSchema } from "@/lib/validation";
import { env } from "@/lib/env";

/**
 * Simulação de financiamento – mesmo fluxo do site atual: os dados são enviados por e-mail
 * à FB Motors. O site NÃO grava esses dados em banco nem em log (minimização – LGPD).
 */
export type FinancingState = { ok?: boolean; error?: string; fields?: Record<string, string> } | undefined;

const GENERIC = "Não foi possível enviar agora. Tente novamente ou fale com a gente pelo WhatsApp.";

export async function submitFinancing(_prev: FinancingState, formData: FormData): Promise<FinancingState> {
  try {
    await assertSameOrigin();

    // Anti-robô: campo invisível + tempo mínimo de preenchimento (4 s).
    if (String(formData.get("empresa") ?? "") !== "") return { ok: true };
    const startedAt = Number(formData.get("t") ?? 0);
    if (!startedAt || Date.now() - startedAt < 4000) return { error: "Confira os dados e envie novamente." };

    const ipKey = hashKey(await clientIp());
    const [perIp, global] = await Promise.all([hit(`fin:ip:${ipKey}`, 5, 60 * 60), hit("fin:global", 200, 60 * 60)]);
    if (!perIp.allowed || !global.allowed) {
      log.warn("financing.rate_limited", {});
      return { error: "Muitas solicitações. Tente novamente mais tarde ou chame no WhatsApp." };
    }

    const parsed = financingSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.message;
      return { error: "Confira os campos destacados.", fields };
    }
    const d = parsed.data;
    const cpf = d.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    const cel = d.celular.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    const nasc = d.nascimento.split("-").reverse().join("/");
    const entrada = formatPrice(d.entrada * 100);
    const veiculo = d.veiculo || "Não informado";
    const anuncio = d.veiculo && /^[a-z0-9-]{1,100}$/.test(d.veiculo) ? `${env.siteUrl}/veiculo/${d.veiculo}` : "";

    const rows: [string, string][] = [
      ["Nome", d.nome],
      ["Celular", cel],
      ["CPF", cpf],
      ["E-mail", d.email],
      ["Nascimento", nasc],
      ["Entrada", entrada],
      ["Parcelas", `${d.parcelas}x`],
      ["Veículo", anuncio || veiculo],
    ];
    const html = `<h2>Nova simulação de financiamento pelo site</h2><table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif">${rows
      .map(([k, v]) => `<tr><th align="left" style="border:1px solid #ddd">${k}</th><td style="border:1px solid #ddd">${escapeHtml(v)}</td></tr>`)
      .join("")}</table><p style="font-size:12px;color:#666">O titular concordou com a Política de Privacidade. Use estes dados somente para a análise de crédito solicitada e exclua-os quando não forem mais necessários.</p>`;
    const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");

    const result = await sendMail({
      subject: `Simulação de financiamento – ${d.nome}`,
      html,
      text,
      replyTo: d.email,
    });
    if (result === "sent" || result === "dev-skipped") {
      log.info("financing.sent", { mode: result });
      return { ok: true };
    }
    return { error: GENERIC };
  } catch (err) {
    if (err instanceof SecurityError) {
      log.warn("security.blocked", { event: "financing", reason: err.reason });
      return { error: "Requisição bloqueada. Recarregue a página." };
    }
    log.error("financing.error", { err });
    return { error: GENERIC };
  }
}

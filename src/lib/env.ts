import "server-only";
import { z } from "zod";

/**
 * Configuração segura das integrações.
 * - Lida SOMENTE no servidor ("server-only" quebra o build se for importada no navegador).
 * - Validada na inicialização: em produção, variáveis obrigatórias ausentes derrubam o
 *   processo em vez de rodar com configuração insegura.
 * - Nenhum valor daqui deve ser enviado ao cliente.
 */
const isProd = process.env.NODE_ENV === "production";

const schema = z.object({
  SITE_URL: z.url().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  RATE_LIMIT_SECRET: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  LEADS_EMAIL_TO: z.string().optional(),
  META_ACCESS_TOKEN: z.string().optional(),
  META_PAGE_ID: z.string().regex(/^\d+$/).optional(),
  META_IG_USER_ID: z.string().regex(/^\d+$/).optional(),
  META_GRAPH_VERSION: z.string().regex(/^v\d+\.\d+$/).default("v26.0"),
});

const parsed = schema.safeParse({
  SITE_URL: process.env.SITE_URL || undefined,
  DATABASE_URL: process.env.DATABASE_URL || undefined,
  RATE_LIMIT_SECRET: process.env.RATE_LIMIT_SECRET || undefined,
  BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN || undefined,
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  EMAIL_FROM: process.env.EMAIL_FROM || undefined,
  LEADS_EMAIL_TO: process.env.LEADS_EMAIL_TO || undefined,
  META_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN || undefined,
  META_PAGE_ID: process.env.META_PAGE_ID || undefined,
  META_IG_USER_ID: process.env.META_IG_USER_ID || undefined,
  META_GRAPH_VERSION: process.env.META_GRAPH_VERSION || undefined,
});

if (!parsed.success) {
  // Mensagem sem valores – só os nomes das variáveis com problema.
  throw new Error(
    "Configuração inválida: " + parsed.error.issues.map((i) => i.path.join(".")).join(", "),
  );
}

const raw = parsed.data;

// O build (next build) também roda com NODE_ENV=production, mas sem acesso aos segredos
// em algumas plataformas; a checagem rígida acontece no primeiro uso em tempo de execução.
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

function required(name: keyof typeof raw, value: string | undefined, minLength = 1): string {
  if (!value || value.length < minLength) {
    if (isProd && !isBuild) {
      throw new Error(`Variável de ambiente obrigatória ausente ou fraca: ${name}`);
    }
    return "";
  }
  return value;
}

export const env = {
  isProd,
  siteUrl: raw.SITE_URL.replace(/\/+$/, ""),
  get databaseUrl() {
    return isProd ? required("DATABASE_URL", raw.DATABASE_URL) : raw.DATABASE_URL ?? "";
  },
  get rateLimitSecret() {
    const v = isProd
      ? required("RATE_LIMIT_SECRET", raw.RATE_LIMIT_SECRET, 32)
      : raw.RATE_LIMIT_SECRET ?? "";
    return v || "dev-only-rate-limit-secret-not-for-production";
  },
  /** Envio de e-mails (simulações de financiamento). Opcional: sem ele, o formulário fica indisponível em produção. */
  email: {
    apiKey: raw.RESEND_API_KEY ?? "",
    from: raw.EMAIL_FROM ?? "",
    // padrão: e-mail oficial da loja (definido pela FB Motors em 02/12/2026)
    to: (raw.LEADS_EMAIL_TO ?? "fbmotorssc@gmail.com")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
      .slice(0, 5),
  },
  /** Publicação no Instagram e na Página do Facebook. Opcional: sem ela, o painel publica só no site. */
  meta: {
    token: raw.META_ACCESS_TOKEN ?? "",
    pageId: raw.META_PAGE_ID ?? "",
    igUserId: raw.META_IG_USER_ID ?? "",
    version: raw.META_GRAPH_VERSION,
  },
  get blobToken() {
    return isProd ? required("BLOB_READ_WRITE_TOKEN", raw.BLOB_READ_WRITE_TOKEN) : raw.BLOB_READ_WRITE_TOKEN ?? "";
  },
};

import "server-only";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import { schema } from "@/db";
import { isValidCpf, onlyDigits } from "./br";
import { clean } from "./validation";

/**
 * Cadastros do painel que seguem o mesmo fluxo (ficha → salvar → lista).
 * Cada um define tabela, validação do servidor, quem pode mexer e para onde voltar.
 */
const text = (max: number) => z.string().default("").transform(clean).pipe(z.string().max(max));
const required = (max: number) => z.string().default("").transform(clean).pipe(z.string().min(1).max(max));
const digits = (max: number) => z.string().default("").transform(onlyDigits).pipe(z.string().max(max));
export const id = z.string().default("").refine((v) => v === "" || /^[1-9]\d{0,8}$/.test(v)).transform((v) => (v ? Number(v) : null));
const isDate = (v: string) => /^(19|20)\d{2}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
export const dateReq = z.string().refine(isDate);
export const date = z.string().default("").refine((v) => v === "" || isDate(v)).transform((v) => v || null);

/** "1.234,50", "1234.5" ou "R$ 1.234" → centavos. Vazio → null. */
export function parseMoney(raw: string): number | null | undefined {
  const v = raw.replace(/[R$\s\u00a0]/g, "");
  if (!v) return null;
  const plain = v.includes(",") ? v.replace(/\./g, "").replace(",", ".") : /^\d+\.\d{1,2}$/.test(v) ? v : v.replace(/\./g, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(plain)) return undefined;
  const cents = Math.round(Number(plain) * 100);
  return cents <= 2_000_000_000 ? cents : undefined;
}
export const money = z.string().default("").transform((v, ctx) => {
  const cents = parseMoney(v);
  if (cents === undefined) {
    ctx.addIssue({ code: "custom", message: "valor" });
    return z.NEVER;
  }
  return cents;
});
export const moneyReq = money.refine((v): v is number => v !== null && v > 0, "valor");
export const check = z.preprocess((v) => v === "on", z.boolean());
const email = z.string().default("").transform((s) => s.trim().toLowerCase()).refine((v) => v === "" || z.email().max(254).safeParse(v).success);
export const plate = z.string().default("").transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "")).refine((v) => v === "" || /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(v));
const document = z.string().default("").transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .refine((v) => v === "" || (v.length === 11 ? isValidCpf(v) : /^[A-Z0-9]{12}\d{2}$/.test(v)));

type Def = {
  title: string;
  table: PgTable & { id: PgColumn };
  schema: z.ZodType<Record<string, unknown>>;
  managerOnly?: boolean;
  list: (data: Record<string, unknown>) => string;
};

export const RECORDS = {
  contato: {
    title: "Contato",
    table: schema.contacts,
    schema: z.object({
      kind: z.enum(["cliente", "fornecedor"]), name: required(120), document, rg: text(20), phone: digits(13), email,
      birthDate: date, address: text(160), city: text(80), service: text(80), serviceCents: money, notes: text(2000),
    }).transform((d) => (d.kind === "fornecedor" ? d : { ...d, service: "", serviceCents: null })),
    list: (d) => `/painel/contatos?tipo=${d.kind}`,
  },
  lead: {
    title: "Atendimento",
    table: schema.leads,
    schema: z.object({
      name: required(120), phone: digits(13), email, source: text(40),
      stage: z.enum(["novo", "atendimento", "visita", "proposta", "ganho", "perdido"]),
      vehicleId: id, ownerId: id, nextContact: date, notes: text(4000),
    }),
    list: () => "/painel/crm",
  },
  compromisso: {
    title: "Compromisso",
    table: schema.appointments,
    schema: z.object({
      title: required(120), kind: text(30), day: dateReq, time: z.string().default("").refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v)),
      contactId: id, vehicleId: id, ownerId: id, done: check, notes: text(2000),
    }),
    list: () => "/painel/agenda",
  },
  avaliacao: {
    title: "Avaliação",
    table: schema.appraisals,
    schema: z.object({
      vehicle: required(120), plate, year: text(9),
      km: z.string().default("").transform(onlyDigits).pipe(z.string().max(7)).transform((v) => (v ? Number(v) : null)),
      ownerName: text(120), ownerPhone: digits(13), askingCents: money, fipeCents: money, repairCents: money, offerCents: money,
      status: z.enum(["analise", "oferta", "comprado", "recusado"]), notes: text(2000),
    }),
    list: () => "/painel/avaliacoes",
  },
  lancamento: {
    title: "Conta",
    table: schema.financeEntries,
    managerOnly: true,
    schema: z.object({
      kind: z.enum(["pagar", "receber"]), description: required(160), category: text(60), amountCents: moneyReq, dueDate: dateReq,
      paidDate: date, method: text(40), contactId: id, vehicleId: id, chequeNumber: text(30), chequeBank: text(60),
      chequeStatus: z.enum(["", "carteira", "depositado", "compensado", "devolvido"]).default(""), notes: text(1000),
    }),
    list: (d) => `/painel/financeiro?aba=${d.kind}`,
  },
  nota: {
    title: "Nota fiscal",
    table: schema.invoices,
    managerOnly: true,
    schema: z.object({
      kind: z.enum(["entrada", "saida"]), number: required(20), issuedOn: dateReq, amountCents: moneyReq,
      accessKey: z.string().default("").transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "")).refine((v) => v === "" || v.length === 44),
      contactId: id, vehicleId: id, notes: text(1000),
    }),
    list: () => "/painel/notas",
  },
} satisfies Record<string, Def>;

export type RecordType = keyof typeof RECORDS;
export const recordDef = (tipo: string): Def | null => (Object.hasOwn(RECORDS, tipo) ? (RECORDS[tipo as RecordType] as Def) : null);

export const FIELD_LABELS: Record<string, string> = {
  name: "nome", serviceCents: "valor do serviço", document: "CPF/CNPJ", email: "e-mail", birthDate: "nascimento", phone: "telefone", title: "título", day: "data", time: "hora",
  vehicle: "veículo", plate: "placa", km: "quilometragem", ownerPhone: "telefone", askingCents: "valor pedido", fipeCents: "FIPE",
  repairCents: "reparos", offerCents: "oferta", description: "descrição", amountCents: "valor", dueDate: "vencimento", paidDate: "data do pagamento",
  number: "número", issuedOn: "emissão", accessKey: "chave de acesso (44 caracteres)", nextContact: "próximo contato", renavam: "Renavam",
  chassis: "chassi (17 caracteres)", entryDate: "data de entrada", costCents: "custo", minPriceCents: "preço mínimo", vehicleId: "veículo",
  clientId: "cliente", priceCents: "valor da venda", soldOn: "data da venda", downCents: "entrada", tradeCents: "valor da troca",
  commissionCents: "comissão", installments: "parcelas", firstDue: "primeiro vencimento", stockDays: "dias no pátio", methods: "formas de pagamento",
};
export function fieldErrors(issues: readonly { path: PropertyKey[] }[]): string {
  const names = [...new Set(issues.map((i) => FIELD_LABELS[String(i.path[0])] ?? String(i.path[0])))];
  return `Confira: ${names.join(", ")}.`;
}

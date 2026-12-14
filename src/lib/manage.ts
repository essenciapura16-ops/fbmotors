import "server-only";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lte, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Vehicle, VehicleInternal } from "@/db/schema";
import { site } from "@/config/site";
import { daysBetween, todayISO } from "./format";

export type Option = [value: string, label: string];

export const STAGES: Option[] = [
  ["novo", "Novo"], ["atendimento", "Em atendimento"], ["visita", "Visita / test-drive"],
  ["proposta", "Proposta"], ["ganho", "Vendido"], ["perdido", "Perdido"],
];
export const PLATING: Option[] = [
  ["nao_informado", "Não informado"], ["em_dia", "Em dia"], ["pendente", "Pendente"], ["em_andamento", "Em andamento"],
];
export const APPRAISAL: Option[] = [
  ["analise", "Em análise"], ["oferta", "Oferta feita"], ["comprado", "Comprado"], ["recusado", "Não fechou"],
];
export const CHEQUE: Option[] = [
  ["", "Não é cheque"], ["carteira", "Em carteira"], ["depositado", "Depositado"], ["compensado", "Compensado"], ["devolvido", "Devolvido"],
];
export const PURCHASE = "Compra de veículo";
export const CATEGORIES = [
  "Venda de veículo", PURCHASE, "Oficina e revisão", "Estética e lavagem", "Pneus e peças", "Documentação e taxas",
  "Comissão", "Salários", "Aluguel", "Água, luz e internet", "Marketing", "Impostos", "Outros",
];
export const CHECKLIST: Option[] = [
  ["manual", "Manual e chave reserva"], ["doc", "Documento (CRLV) em mãos"], ["multas", "Multas e débitos consultados"],
  ["laudo", "Laudo cautelar"], ["motor", "Motor e câmbio"], ["freios", "Freios e suspensão"], ["pneus", "Pneus e estepe"],
  ["eletrica", "Elétrica, luzes e painel"], ["ar", "Ar-condicionado"], ["lataria", "Lataria e pintura"],
  ["interior", "Interior e bancos"], ["ferramentas", "Macaco, chave de roda e triângulo"], ["higienizacao", "Lavagem e higienização"],
];
export const labelOf = (list: Option[], value: string) => list.find(([v]) => v === value)?.[1] ?? value;

const DEFAULTS = {
  companyName: site.legal.companyName as string,
  cnpj: "",
  address: `${site.address.street}, ${site.address.district}, ${site.address.city}/${site.address.state}`,
  phone: site.whatsapp.display as string,
  methods: "Pix\nDinheiro\nTransferência\nCartão\nFinanciamento\nBoleto\nCheque",
  stockDays: "60",
};
export type Settings = typeof DEFAULTS;
export const SETTING_KEYS = Object.keys(DEFAULTS) as (keyof Settings)[];

export async function getSettings(): Promise<Settings & { methodList: string[]; stockLimit: number }> {
  const db = await getDb();
  const rows = await db.select().from(schema.appSettings);
  const s: Settings = { ...DEFAULTS };
  for (const r of rows) if (r.key in s) s[r.key as keyof Settings] = r.value;
  return { ...s, methodList: s.methods.split("\n").map((m) => m.trim()).filter(Boolean), stockLimit: Number(s.stockDays) || 60 };
}

/** Listas para os campos de seleção. */
export async function vehicleOptions(onlyInStock = false): Promise<Option[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.vehicles.id, brand: schema.vehicles.brand, model: schema.vehicles.model, year: schema.vehicles.yearModel, status: schema.vehicles.status, plate: schema.vehicleInternal.plate })
    .from(schema.vehicles)
    .leftJoin(schema.vehicleInternal, eq(schema.vehicleInternal.vehicleId, schema.vehicles.id))
    .where(onlyInStock ? ne(schema.vehicles.status, "vendido") : undefined)
    .orderBy(asc(schema.vehicles.brand), asc(schema.vehicles.model));
  return rows.map((r) => [String(r.id), `${r.brand} ${r.model} ${r.year}${r.plate ? ` · ${r.plate}` : ""}${r.status === "vendido" ? " (vendido)" : ""}`]);
}
export async function contactOptions(kind?: "cliente" | "fornecedor"): Promise<Option[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: schema.contacts.id, name: schema.contacts.name })
    .from(schema.contacts)
    .where(kind ? eq(schema.contacts.kind, kind) : undefined)
    .orderBy(asc(schema.contacts.name));
  return rows.map((r) => [String(r.id), r.name]);
}
/** Fornecedores com valor combinado, para lançar o serviço com um clique. */
export async function pricedSuppliers() {
  const db = await getDb();
  const c = schema.contacts;
  return db
    .select({ id: c.id, name: c.name, service: c.service, serviceCents: c.serviceCents })
    .from(c)
    .where(and(eq(c.kind, "fornecedor"), gt(c.serviceCents, 0)))
    .orderBy(asc(c.service), asc(c.name));
}
export async function userOptions(): Promise<Option[]> {
  const db = await getDb();
  const rows = await db.select({ id: schema.adminUsers.id, name: schema.adminUsers.name }).from(schema.adminUsers).where(eq(schema.adminUsers.active, true)).orderBy(asc(schema.adminUsers.name));
  return rows.map((r) => [String(r.id), r.name]);
}

/** Entrada informada pela equipe ou, na falta dela, a data do cadastro. */
export function daysInStock(v: Vehicle, i: VehicleInternal | null): number {
  const entry = i?.entryDate ?? v.createdAt.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return Math.max(0, daysBetween(entry, todayISO()));
}

export async function internalMap(ids?: number[]): Promise<Map<number, VehicleInternal>> {
  if (ids && ids.length === 0) return new Map();
  const db = await getDb();
  const rows = await db.select().from(schema.vehicleInternal).where(ids ? inArray(schema.vehicleInternal.vehicleId, ids) : undefined);
  return new Map(rows.map((r) => [r.vehicleId, r]));
}

/** Gastos por veículo, sem a compra (que já está no custo do cadastro interno). */
export async function expenseMap(): Promise<Map<number, number>> {
  const db = await getDb();
  const f = schema.financeEntries;
  const rows = await db.select({ vehicleId: f.vehicleId, amount: f.amountCents }).from(f).where(and(eq(f.kind, "pagar"), ne(f.category, PURCHASE)));
  const map = new Map<number, number>();
  for (const r of rows) if (r.vehicleId) map.set(r.vehicleId, (map.get(r.vehicleId) ?? 0) + r.amount);
  return map;
}

export function pendencies(v: Vehicle & { photos: unknown[] }, i: VehicleInternal | null, manager: boolean, limit: number): string[] {
  const list: string[] = [];
  if (v.photos.length === 0) list.push("Sem fotos");
  if (v.priceCents === null) list.push("Sem preço");
  if (!v.published) list.push("Fora do site");
  if (!i?.plate) list.push("Sem placa");
  if (manager && i?.costCents == null) list.push("Sem custo");
  if (i?.plating === "pendente" || i?.plating === "em_andamento") list.push(`Documentação: ${labelOf(PLATING, i.plating).toLowerCase()}`);
  const checks = Object.values(i?.checklist ?? {});
  const bad = checks.filter((c) => c === "problema").length;
  if (bad) list.push(`Checklist: ${bad} problema(s)`);
  else if (checks.length < CHECKLIST.length) list.push(`Checklist: ${checks.length}/${CHECKLIST.length}`);
  const days = daysInStock(v, i);
  if (days > limit) list.push(`${days} dias no pátio`);
  return list;
}

export type SaleRow = {
  sale: typeof schema.sales.$inferSelect;
  vehicle: { brand: string; model: string; yearModel: number };
  client: string;
  seller: string | null;
  cost: number | null;
};
export async function listSales(opts: { from?: string; to?: string; sellerId?: number; canceled?: boolean } = {}): Promise<SaleRow[]> {
  const db = await getDb();
  const s = schema.sales;
  return db
    .select({
      sale: s,
      vehicle: { brand: schema.vehicles.brand, model: schema.vehicles.model, yearModel: schema.vehicles.yearModel },
      client: schema.contacts.name,
      seller: schema.adminUsers.name,
      cost: schema.vehicleInternal.costCents,
    })
    .from(s)
    .innerJoin(schema.vehicles, eq(s.vehicleId, schema.vehicles.id))
    .innerJoin(schema.contacts, eq(s.clientId, schema.contacts.id))
    .leftJoin(schema.adminUsers, eq(s.sellerId, schema.adminUsers.id))
    .leftJoin(schema.vehicleInternal, eq(schema.vehicleInternal.vehicleId, s.vehicleId))
    .where(and(
      opts.canceled ? undefined : isNull(s.canceledAt),
      opts.from ? gte(s.soldOn, opts.from) : undefined,
      opts.to ? lte(s.soldOn, opts.to) : undefined,
      opts.sellerId ? eq(s.sellerId, opts.sellerId) : undefined,
    ))
    .orderBy(desc(s.soldOn), desc(s.id));
}

/** Aceita só datas reais vindas do endereço (?de=, ?ate=). */
export function isoParam(value: string | undefined, fallback: string): string {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

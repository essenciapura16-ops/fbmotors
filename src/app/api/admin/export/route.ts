import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { audit, getSession } from "@/lib/auth";
import { formatDate, todayISO } from "@/lib/format";
import { daysInStock, expenseMap, internalMap, isoParam, listSales } from "@/lib/manage";
import { hit } from "@/lib/rate-limit";
import { adminListVehicles } from "@/lib/vehicles";

type Cell = string | number | null | undefined;
const brl = (cents: number | null | undefined) => (cents == null ? "" : (cents / 100).toFixed(2).replace(".", ","));

/** Textos que o Excel interpretaria como fórmula (=, +, -, @) ganham um apóstrofo: dado de cliente nunca vira comando. */
function cell(v: Cell): string {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Exportação em CSV, só para administrador. */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return new Response("Sessão expirada.", { status: 401 });
  if (session.user.role !== "admin") return new Response("Sem permissão.", { status: 403 });
  if (!(await hit(`export:user:${session.user.id}`, 20, 10 * 60)).allowed) return new Response("Muitas exportações. Aguarde.", { status: 429 });

  const p = new URL(req.url).searchParams;
  const tipo = p.get("tipo") ?? "";
  const from = isoParam(p.get("de") ?? undefined, "2000-01-01");
  const to = isoParam(p.get("ate") ?? undefined, todayISO());
  const db = await getDb();
  let rows: Cell[][];

  if (tipo === "estoque") {
    const [all, internal, spent] = await Promise.all([adminListVehicles(), internalMap(), expenseMap()]);
    rows = [["Marca", "Modelo", "Versão", "Fabricação", "Modelo (ano)", "Km", "Cor", "Placa", "Renavam", "Chassi", "Origem", "Situação", "No site", "Dias no pátio", "Custo", "Gastos", "Preço"]];
    for (const v of all) {
      const i = internal.get(v.id) ?? null;
      rows.push([v.brand, v.model, v.version, v.yearFab, v.yearModel, v.km, v.color, i?.plate, i?.renavam, i?.chassis, i?.origin ?? "loja", v.status, v.published ? "sim" : "não", v.status === "vendido" ? "" : daysInStock(v, i), brl(i?.costCents), brl(spent.get(v.id) ?? 0), brl(v.priceCents)]);
    }
  } else if (tipo === "vendas") {
    rows = [["Data", "Veículo", "Cliente", "Vendedor", "Valor", "Entrada", "Troca", "Custo"]];
    for (const r of await listSales({ from, to })) rows.push([formatDate(r.sale.soldOn), `${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.yearModel}`, r.client, r.seller, brl(r.sale.priceCents), brl(r.sale.downCents), brl(r.sale.tradeCents), brl(r.cost)]);
  } else if (tipo === "financeiro") {
    const f = schema.financeEntries;
    rows = [["Tipo", "Descrição", "Categoria", "Vencimento", "Pago em", "Forma", "Valor", "Conferido"]];
    for (const e of await db.select().from(f).where(and(gte(f.dueDate, from), lte(f.dueDate, to))).orderBy(asc(f.dueDate))) rows.push([e.kind, e.description, e.category, formatDate(e.dueDate), e.paidDate ? formatDate(e.paidDate) : "", e.method, brl(e.amountCents), e.reconciled ? "sim" : "não"]);
  } else if (tipo === "contatos") {
    const c = schema.contacts;
    rows = [["Tipo", "Nome", "CPF/CNPJ", "Telefone", "E-mail", "Nascimento", "Cidade", "Endereço", "Serviço", "Valor do serviço"]];
    for (const r of await db.select().from(c).orderBy(asc(c.name))) rows.push([r.kind, r.name, r.document, r.phone, r.email, r.birthDate ? formatDate(r.birthDate) : "", r.city, r.address, r.service, brl(r.serviceCents)]);
  } else return new Response("Exportação inválida.", { status: 400 });

  await audit(session.user.id, "exportacao", tipo);
  // BOM + ponto e vírgula: o Excel em português abre com acentos e colunas certas
  return new Response("﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fbmotors-${tipo}-${todayISO()}.csv"`, "Cache-Control": "no-store" },
  });
}

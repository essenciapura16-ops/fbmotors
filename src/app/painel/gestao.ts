"use server";

import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { failure, guard, pgCode, type FormState } from "@/lib/action-guard";
import { audit, destroyOtherSessions } from "@/lib/auth";
import { addMonths, formatMoney, todayISO } from "@/lib/format";
import { CHECKLIST, SETTING_KEYS } from "@/lib/manage";
import { hashPassword } from "@/lib/password";
import { date, dateReq, fieldErrors, id as idField, money, moneyReq, parseMoney, plate, recordDef } from "@/lib/records";
import { clean } from "@/lib/validation";

const rowId = (formData: FormData, name = "id") => {
  const n = Number(formData.get(name));
  return Number.isSafeInteger(n) && n > 0 && n < 2 ** 31 ? n : null;
};
const str = (max: number) => z.string().default("").transform(clean).pipe(z.string().max(max));
const refresh = () => revalidatePath("/painel", "layout");

// ------------------------------------------------------------------ fichas
export async function saveRecordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let to: string;
  try {
    const tipo = String(formData.get("tipo") ?? "");
    const def = recordDef(tipo);
    const session = await guard(formData, def?.managerOnly);
    if (!def) return { error: "Cadastro inválido." };
    const parsed = def.schema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: fieldErrors(parsed.error.issues) };
    const data = parsed.data;
    const db = await getDb();
    const id = rowId(formData);
    if (id) {
      const done = await db.update(def.table).set(data).where(eq(def.table.id, id)).returning({ id: def.table.id });
      if (done.length === 0) return { error: "Registro não encontrado." };
      await audit(session.user.id, `${tipo}_editado`, `#${id}`);
    } else {
      let rows = [data];
      if (tipo === "lancamento") {
        // "repetir": aluguel, parcelas etc. Só a primeira pode nascer já paga.
        const times = Math.min(60, Math.max(1, Number(formData.get("repeat")) || 1));
        rows = Array.from({ length: times }, (_, i) => ({
          ...data,
          description: times > 1 ? `${data.description} (${i + 1}/${times})` : data.description,
          dueDate: addMonths(String(data.dueDate), i),
          paidDate: i === 0 ? data.paidDate : null,
        }));
      }
      const made = await db.insert(def.table).values(rows).returning({ id: def.table.id });
      await audit(session.user.id, `${tipo}_criado`, `#${made[0].id}`);
    }
    refresh();
    to = def.list(data);
  } catch (err) {
    if (pgCode(err) === "23503") return { error: "O cliente, veículo ou responsável escolhido não existe mais. Recarregue a página." };
    return failure("record.save_error", err);
  }
  redirect(to + (to.includes("?") ? "&" : "?") + "salvo=1");
}

export async function deleteRecordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let to: string;
  try {
    const session = await guard(formData, true);
    const tipo = String(formData.get("tipo") ?? "");
    const def = recordDef(tipo);
    const id = rowId(formData);
    if (!def || !id) return { error: "Registro não encontrado." };
    const db = await getDb();
    const [row] = await db.delete(def.table).where(eq(def.table.id, id)).returning();
    await audit(session.user.id, `${tipo}_excluido`, `#${id}`);
    refresh();
    to = def.list((row ?? {}) as Record<string, unknown>);
  } catch (err) {
    if (pgCode(err) === "23503") return { error: "Não dá para excluir: existe uma venda ligada a este cadastro." };
    return failure("record.delete_error", err);
  }
  redirect(to);
}

// ------------------------------------------------------------------ atalhos das listas
export async function quickAction(formData: FormData): Promise<void> {
  try {
    const what = String(formData.get("what") ?? "");
    const session = await guard(formData, ["pago", "conferido"].includes(what));
    const id = rowId(formData);
    if (!id) return;
    const db = await getDb();
    const on = formData.get("value") === "1";
    const f = schema.financeEntries;
    if (what === "pago") await db.update(f).set(on ? { paidDate: todayISO() } : { paidDate: null, reconciled: false }).where(eq(f.id, id));
    else if (what === "conferido") await db.update(f).set({ reconciled: on }).where(eq(f.id, id));
    else if (what === "feito") await db.update(schema.appointments).set({ done: on }).where(eq(schema.appointments.id, id));
    else if (what === "fora-do-site") {
      await db.update(schema.vehicles).set({ published: false, updatedAt: new Date() }).where(eq(schema.vehicles.id, id));
      revalidatePath("/", "layout");
    } else return;
    await audit(session.user.id, `${what}_${on ? "sim" : "nao"}`, `#${id}`);
    refresh();
  } catch (err) {
    failure("quick.error", err);
  }
}

export async function leadStageAction(formData: FormData): Promise<void> {
  try {
    const session = await guard(formData);
    const id = rowId(formData);
    const stage = z.enum(["novo", "atendimento", "visita", "proposta", "ganho", "perdido"]).safeParse(formData.get("stage"));
    if (!id || !stage.success) return;
    const db = await getDb();
    await db.update(schema.leads).set({ stage: stage.data }).where(eq(schema.leads.id, id));
    await audit(session.user.id, "lead_etapa", `#${id} ${stage.data}`);
    refresh();
  } catch (err) {
    failure("lead.stage_error", err);
  }
}

// ------------------------------------------------------------------ dados internos do veículo
const internalSchema = z.object({
  plate,
  renavam: z.string().default("").transform((v) => v.replace(/\D/g, "")).pipe(z.string().max(11)),
  chassis: z.string().default("").transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "")).refine((v) => v === "" || v.length === 17),
  origin: z.enum(["loja", "consignado"]),
  entryDate: date,
  plating: z.enum(["nao_informado", "em_dia", "pendente", "em_andamento"]),
  platingNotes: str(1000),
  notes: str(2000),
});
const internalMoney = z.object({ supplierId: idField, costCents: money, minPriceCents: money, fipeCents: money });

export async function saveInternalAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData);
    const vehicleId = rowId(formData);
    if (!vehicleId) return { error: "Veículo não encontrado." };
    const raw = Object.fromEntries(formData);
    const base = internalSchema.safeParse(raw);
    if (!base.success) return { error: fieldErrors(base.error.issues) };
    let data: Partial<typeof schema.vehicleInternal.$inferInsert> = base.data;
    // custo e dono: campos enviados por um vendedor são ignorados
    if (session.user.role === "admin") {
      const m = internalMoney.safeParse(raw);
      if (!m.success) return { error: fieldErrors(m.error.issues) };
      data = { ...data, ...m.data };
    }
    const db = await getDb();
    await db.insert(schema.vehicleInternal).values({ ...data, vehicleId }).onConflictDoUpdate({ target: schema.vehicleInternal.vehicleId, set: data });
    await audit(session.user.id, "veiculo_interno", `#${vehicleId}`);
    refresh();
    return { ok: "Dados internos salvos." };
  } catch (err) {
    return failure("vehicle.internal_error", err);
  }
}

export async function saveChecklistAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData);
    const vehicleId = rowId(formData);
    if (!vehicleId) return { error: "Veículo não encontrado." };
    const checklist: Record<string, "ok" | "problema"> = {};
    for (const [key] of CHECKLIST) {
      const v = formData.get(`c_${key}`);
      if (v === "ok" || v === "problema") checklist[key] = v;
    }
    const data = { checklist, checklistNotes: clean(String(formData.get("checklistNotes") ?? "")).slice(0, 2000) };
    const db = await getDb();
    await db.insert(schema.vehicleInternal).values({ ...data, vehicleId }).onConflictDoUpdate({ target: schema.vehicleInternal.vehicleId, set: data });
    await audit(session.user.id, "checklist_salvo", `#${vehicleId}`);
    refresh();
    return { ok: "Checklist salvo." };
  } catch (err) {
    return failure("vehicle.checklist_error", err);
  }
}

/** Atualização de valores em lote: grava só o que mudou. */
export async function updatePricesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData, true);
    const changes: { id: number; cents: number | null }[] = [];
    for (const [key, value] of formData) {
      const m = /^price_(\d{1,9})$/.exec(key);
      if (!m) continue;
      const cents = parseMoney(String(value));
      if (cents === undefined || cents === 0) return { error: `Preço inválido: “${String(value).slice(0, 20)}”. Nada foi alterado.` };
      if (String(cents ?? "") !== String(formData.get(`old_${m[1]}`) ?? "")) changes.push({ id: Number(m[1]), cents });
    }
    if (changes.length === 0) return { ok: "Nenhum preço mudou." };
    const db = await getDb();
    await db.transaction(async (tx) => {
      for (const c of changes) await tx.update(schema.vehicles).set({ priceCents: c.cents, updatedAt: new Date() }).where(eq(schema.vehicles.id, c.id));
    });
    await audit(session.user.id, "precos_atualizados", changes.map((c) => `#${c.id}`).join(" "));
    revalidatePath("/", "layout");
    return { ok: `${changes.length} preço(s) atualizado(s) no site. Posts já feitos nas redes não mudam.` };
  } catch (err) {
    return failure("prices.error", err);
  }
}

// ------------------------------------------------------------------ vendas
const saleSchema = z.object({
  vehicleId: idField.refine((v): v is number => v !== null),
  clientId: idField.refine((v): v is number => v !== null),
  sellerId: idField,
  soldOn: dateReq,
  priceCents: moneyReq,
  downCents: money.transform((v) => v ?? 0),
  downMethod: str(40),
  tradeCents: money.transform((v) => v ?? 0),
  tradeVehicle: str(160),
  installments: z.coerce.number().int().min(1).max(60),
  method: str(40),
  firstDue: date,
  commissionCents: money.transform((v) => v ?? 0),
  notes: str(2000),
});

export async function createSaleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let saleId: number;
  try {
    const session = await guard(formData);
    const parsed = saleSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: fieldErrors(parsed.error.issues) };
    const d = parsed.data;
    const manager = session.user.role === "admin";
    const sellerId = manager ? d.sellerId : session.user.id;
    const rest = d.priceCents - d.downCents - d.tradeCents;
    if (rest < 0) return { error: "Entrada + troca passam do valor da venda." };
    if (rest > 0 && !d.firstDue) return { error: `Falta receber ${formatMoney(rest)}: informe o vencimento.` };
    if (d.tradeCents > 0 && !d.tradeVehicle) return { error: "Descreva o veículo que entrou na troca." };

    const db = await getDb();
    const result = await db.transaction(async (tx) => {
      // trava o veículo: dois vendedores não conseguem vender o mesmo carro
      const [v] = await tx.select().from(schema.vehicles).where(eq(schema.vehicles.id, d.vehicleId)).for("update");
      if (!v || v.status === "vendido") return null;
      const [sale] = await tx.insert(schema.sales).values({
        vehicleId: d.vehicleId, clientId: d.clientId, sellerId, soldOn: d.soldOn, priceCents: d.priceCents, downCents: d.downCents,
        tradeCents: d.tradeCents, tradeVehicle: d.tradeVehicle, installments: rest > 0 ? d.installments : 0, method: d.method, notes: d.notes,
      }).returning({ id: schema.sales.id });
      const name = `${v.brand} ${v.model} ${v.yearModel}`;
      const common = { saleId: sale.id, vehicleId: v.id, contactId: d.clientId, kind: "receber" as const, category: "Venda de veículo" };
      const entries: (typeof schema.financeEntries.$inferInsert)[] = [];
      if (d.downCents > 0) entries.push({ ...common, description: `Entrada – ${name}`, amountCents: d.downCents, dueDate: d.soldOn, paidDate: d.soldOn, method: d.downMethod });
      if (rest > 0) {
        const part = Math.floor(rest / d.installments);
        for (let i = 0; i < d.installments; i++)
          entries.push({
            ...common,
            description: d.installments > 1 ? `Parcela ${i + 1}/${d.installments} – ${name}` : `Saldo – ${name}`,
            amountCents: i === d.installments - 1 ? rest - part * i : part, // a última leva os centavos que sobram
            dueDate: addMonths(d.firstDue!, i),
            method: d.method,
          });
      }
      if (manager && d.commissionCents > 0)
        entries.push({ saleId: sale.id, vehicleId: v.id, kind: "pagar", category: "Comissão", description: `Comissão – ${name}`, amountCents: d.commissionCents, dueDate: d.soldOn });
      if (entries.length) await tx.insert(schema.financeEntries).values(entries);
      await tx.update(schema.vehicles).set({ status: "vendido", updatedAt: new Date() }).where(eq(schema.vehicles.id, v.id));
      return sale.id;
    });
    if (!result) return { error: "Este veículo já está vendido." };
    saleId = result;
    await audit(session.user.id, "venda_criada", `#${saleId}`);
    revalidatePath("/", "layout");
  } catch (err) {
    if (pgCode(err) === "23505") return { error: "Este veículo já tem uma venda registrada." };
    if (pgCode(err) === "23503") return { error: "Cliente ou vendedor não encontrado. Recarregue a página." };
    return failure("sale.error", err);
  }
  redirect(`/painel/vendas/${saleId}?salvo=1`);
}

/** Cancela: o carro volta ao estoque e as contas em aberto somem; o que já foi pago fica no histórico. */
export async function cancelSaleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData, true);
    const id = rowId(formData);
    if (!id) return { error: "Venda não encontrada." };
    const db = await getDb();
    const ok = await db.transaction(async (tx) => {
      const [s] = await tx.update(schema.sales).set({ canceledAt: new Date() }).where(and(eq(schema.sales.id, id), isNull(schema.sales.canceledAt))).returning();
      if (!s) return false;
      const f = schema.financeEntries;
      await tx.delete(f).where(and(eq(f.saleId, id), isNull(f.paidDate)));
      await tx.update(schema.vehicles).set({ status: "disponivel", updatedAt: new Date() }).where(eq(schema.vehicles.id, s.vehicleId));
      return true;
    });
    if (!ok) return { error: "Esta venda já estava cancelada." };
    await audit(session.user.id, "venda_cancelada", `#${id}`);
    revalidatePath("/", "layout");
    return { ok: "Venda cancelada. O veículo voltou ao estoque." };
  } catch (err) {
    return failure("sale.cancel_error", err);
  }
}

// ------------------------------------------------------------------ usuários
const role = z.enum(["admin", "vendedor"]);
const tempPassword = () => randomBytes(15).toString("base64url"); // 20 caracteres

export async function createUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData, true);
    const p = z.object({ name: str(80).pipe(z.string().min(2)), email: z.string().trim().toLowerCase().pipe(z.email().max(254)), role }).safeParse(Object.fromEntries(formData));
    if (!p.success) return { error: fieldErrors(p.error.issues) };
    const password = tempPassword();
    const db = await getDb();
    const [made] = await db.insert(schema.adminUsers).values({ ...p.data, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning({ id: schema.adminUsers.id });
    if (!made) return { error: "Já existe um usuário com esse e-mail." };
    await audit(session.user.id, "usuario_criado", `#${made.id} ${p.data.role}`);
    refresh();
    return { ok: `Usuário ${p.data.name} criado. Senha provisória (aparece só agora):`, secret: password };
  } catch (err) {
    return failure("user.create_error", err);
  }
}

export async function updateUserAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData, true);
    const id = rowId(formData);
    const what = String(formData.get("what") ?? "");
    if (!id) return { error: "Usuário não encontrado." };
    // ninguém mexe no próprio acesso aqui: garante que sempre sobre um administrador
    if (id === session.user.id) return { error: "Para o seu próprio usuário, use Configurações → Senha." };
    const db = await getDb();
    const u = schema.adminUsers;
    let out: FormState;
    if (what === "senha") {
      const password = tempPassword();
      await db.update(u).set({ passwordHash: await hashPassword(password), passwordChangedAt: new Date(), failedLogins: 0, lockedUntil: null }).where(eq(u.id, id));
      out = { ok: "Nova senha provisória (aparece só agora):", secret: password };
    } else if (what === "ativar" || what === "desativar") {
      await db.update(u).set({ active: what === "ativar" }).where(eq(u.id, id));
      out = { ok: what === "ativar" ? "Acesso liberado." : "Acesso bloqueado." };
    } else if (role.safeParse(what).success) {
      await db.update(u).set({ role: role.parse(what) }).where(eq(u.id, id));
      out = { ok: "Função alterada." };
    } else return { error: "Ação inválida." };
    await destroyOtherSessions(id);
    await audit(session.user.id, `usuario_${what}`, `#${id}`);
    refresh();
    return out;
  } catch (err) {
    return failure("user.update_error", err);
  }
}

// ------------------------------------------------------------------ configurações
export async function saveSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData, true);
    const days = Number(formData.get("stockDays"));
    if (!Number.isInteger(days) || days < 1 || days > 999) return { error: "Confira: dias no pátio." };
    const db = await getDb();
    for (const key of SETTING_KEYS) {
      const value = clean(String(formData.get(key) ?? "").replace(/\r\n/g, "\n")).slice(0, 500);
      await db.insert(schema.appSettings).values({ key, value }).onConflictDoUpdate({ target: schema.appSettings.key, set: { value } });
    }
    await audit(session.user.id, "configuracoes_salvas");
    refresh();
    return { ok: "Configurações salvas." };
  } catch (err) {
    return failure("settings.error", err);
  }
}

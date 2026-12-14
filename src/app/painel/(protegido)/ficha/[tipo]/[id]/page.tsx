import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { APPRAISAL, CATEGORIES, CHEQUE, contactOptions, getSettings, STAGES, userOptions, vehicleOptions } from "@/lib/manage";
import { recordDef, type RecordType } from "@/lib/records";
import { deleteRecordAction, saveRecordAction } from "../../../../gestao";
import ActionForm from "../../../../ui/ActionForm";
import { Fields, moneyValue, PageHead, type Field } from "../../../../ui/parts";

type Row = Record<string, string | number | boolean | null | undefined>;
const SOURCES = ["Instagram", "Facebook", "Site", "WhatsApp", "Indicação", "Passou na loja", "Portal de anúncios"];
const EVENTS = ["Visita", "Test-drive", "Entrega", "Emplacamento", "Oficina", "Vistoria", "Outro"];

async function fieldsFor(tipo: RecordType, r: Row, isNew: boolean, userId: number): Promise<Field[]> {
  const pick = (name: string, label: string, options: Field["options"], empty = "Nenhum"): Field => ({ name, label, type: "select", options, empty, value: r[name] });
  const notes = (max: number): Field => ({ name: "notes", label: "Observações", type: "textarea", max, value: r.notes });
  const money = (name: string, label: string, required = false): Field => ({ name, label, type: "money", required, value: moneyValue(r[name] as number | null) });
  switch (tipo) {
    case "contato":
      return [
        { name: "kind", label: "Tipo", type: "select", options: [["cliente", "Cliente"], ["fornecedor", "Fornecedor"]], value: r.kind ?? "cliente", required: true },
        { name: "name", label: "Nome completo ou razão social", value: r.name, required: true },
        { name: "document", label: "CPF ou CNPJ", value: r.document, max: 18 },
        { name: "rg", label: "RG", value: r.rg, max: 20 },
        { name: "phone", label: "Telefone / WhatsApp", type: "tel", value: r.phone, max: 20, placeholder: "(48) 99999-9999" },
        { name: "email", label: "E-mail", type: "email", value: r.email, max: 254 },
        { name: "birthDate", label: "Nascimento", type: "date", value: r.birthDate },
        { name: "city", label: "Cidade/UF", value: r.city, max: 80 },
        { name: "address", label: "Endereço", value: r.address, max: 160, full: true },
        notes(2000),
      ];
    case "lead":
      return [
        { name: "name", label: "Nome", value: r.name, required: true },
        { name: "phone", label: "Telefone / WhatsApp", type: "tel", value: r.phone, max: 20 },
        { name: "email", label: "E-mail", type: "email", value: r.email, max: 254 },
        { name: "source", label: "De onde veio", value: r.source, list: SOURCES, max: 40 },
        { name: "stage", label: "Etapa", type: "select", options: STAGES, value: r.stage ?? "novo", required: true },
        pick("vehicleId", "Veículo de interesse", await vehicleOptions()),
        { ...pick("ownerId", "Responsável", await userOptions()), value: isNew ? userId : r.ownerId },
        { name: "nextContact", label: "Próximo contato", type: "date", value: r.nextContact },
        { ...notes(4000), label: "Histórico da conversa" },
      ];
    case "compromisso":
      return [
        { name: "title", label: "O que é", value: r.title, required: true, placeholder: "Ex.: Test-drive do Compass" },
        { name: "kind", label: "Tipo", value: r.kind, list: EVENTS, max: 30 },
        { name: "day", label: "Data", type: "date", value: r.day ?? todayISO(), required: true },
        { name: "time", label: "Hora", type: "time", value: r.time },
        pick("contactId", "Cliente ou fornecedor", await contactOptions()),
        pick("vehicleId", "Veículo", await vehicleOptions()),
        { ...pick("ownerId", "Responsável", await userOptions()), value: isNew ? userId : r.ownerId },
        { name: "done", label: "Concluído", type: "checkbox", value: r.done },
        notes(2000),
      ];
    case "avaliacao":
      return [
        { name: "vehicle", label: "Veículo", value: r.vehicle, required: true, placeholder: "Ex.: Onix LT 1.0" },
        { name: "plate", label: "Placa", value: r.plate, max: 8 },
        { name: "year", label: "Ano", value: r.year, max: 9, placeholder: "2019/2020" },
        { name: "km", label: "Quilometragem", value: r.km, max: 10 },
        { name: "ownerName", label: "Dono", value: r.ownerName },
        { name: "ownerPhone", label: "Telefone do dono", type: "tel", value: r.ownerPhone, max: 20 },
        money("askingCents", "Quanto pedem (R$)"),
        money("fipeCents", "Tabela FIPE (R$)"),
        money("repairCents", "Reparos estimados (R$)"),
        money("offerCents", "Nossa oferta (R$)"),
        { name: "status", label: "Situação", type: "select", options: APPRAISAL, value: r.status ?? "analise", required: true },
        { ...notes(2000), label: "Estado do veículo e observações" },
      ];
    case "lancamento": {
      const { methodList } = await getSettings();
      return [
        { name: "kind", label: "Tipo", type: "select", options: [["pagar", "Conta a pagar"], ["receber", "Conta a receber"]], value: r.kind ?? "pagar", required: true },
        { name: "description", label: "Descrição", value: r.description, required: true, max: 160 },
        money("amountCents", "Valor (R$)", true),
        { name: "category", label: "Categoria", value: r.category, list: CATEGORIES, max: 60 },
        { name: "dueDate", label: "Vencimento", type: "date", value: r.dueDate ?? todayISO(), required: true },
        { name: "paidDate", label: "Pago / recebido em", type: "date", value: r.paidDate, hint: "Vazio = em aberto." },
        ...(isNew ? [{ name: "repeat", label: "Repetir por quantos meses", type: "number" as const, value: 1, hint: "Cada mês vira uma conta com este mesmo valor." }] : []),
        { name: "method", label: "Forma de pagamento", value: r.method, list: methodList, max: 40 },
        pick("contactId", "Cliente ou fornecedor", await contactOptions()),
        { ...pick("vehicleId", "Veículo", await vehicleOptions()), hint: "Gasto com veículo entra no custo dele." },
        { name: "chequeStatus", label: "Cheque", type: "select", options: CHEQUE, value: r.chequeStatus ?? "" },
        { name: "chequeNumber", label: "Número do cheque", value: r.chequeNumber, max: 30 },
        { name: "chequeBank", label: "Banco do cheque", value: r.chequeBank, max: 60 },
        notes(1000),
      ];
    }
    case "nota":
      return [
        { name: "kind", label: "Tipo", type: "select", options: [["saida", "Saída (venda)"], ["entrada", "Entrada (compra)"]], value: r.kind ?? "saida", required: true },
        { name: "number", label: "Número", value: r.number, required: true, max: 20 },
        { name: "issuedOn", label: "Emissão", type: "date", value: r.issuedOn ?? todayISO(), required: true },
        money("amountCents", "Valor (R$)", true),
        pick("contactId", "Cliente ou fornecedor", await contactOptions()),
        pick("vehicleId", "Veículo", await vehicleOptions()),
        { name: "accessKey", label: "Chave de acesso", value: r.accessKey, max: 60, full: true, hint: "44 caracteres, como no DANFE." },
        notes(1000),
      ];
  }
}

/** Ficha única de cadastro: cria (id = "novo") ou edita qualquer registro do painel. */
export default async function FichaPage({ params, searchParams }: { params: Promise<{ tipo: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const { tipo, id } = await params;
  const def = recordDef(tipo);
  if (!def) notFound();
  const manager = session.user.role === "admin";
  if (def.managerOnly && !manager) redirect("/painel");
  const isNew = id === "novo";
  let row: Row = {};
  if (isNew) {
    const sp = await searchParams; // atalhos: ?kind=receber&vehicleId=12
    for (const key of ["kind", "vehicleId", "contactId", "category"]) if (typeof sp[key] === "string") row[key] = sp[key]!.slice(0, 60);
  } else {
    if (!/^[1-9]\d{0,8}$/.test(id)) notFound();
    const db = await getDb();
    const [found] = await db.select().from(def.table).where(eq(def.table.id, Number(id))).limit(1);
    if (!found) notFound();
    row = found as Row;
  }
  return (
    <>
      <PageHead title={isNew ? `Novo cadastro: ${def.title.toLowerCase()}` : def.title} />
      <ActionForm action={saveRecordAction} csrf={session.csrfToken} submit="Salvar" hidden={{ tipo, id: isNew ? undefined : id }}>
        <Fields fields={await fieldsFor(tipo as RecordType, row, isNew, session.user.id)} />
      </ActionForm>
      {!isNew && manager && (
        <div style={{ marginTop: "1.5rem" }}>
          <ActionForm compact danger action={deleteRecordAction} csrf={session.csrfToken} hidden={{ tipo, id }} submit="Excluir" confirm="Excluir este cadastro? Não dá para desfazer." />
        </div>
      )}
    </>
  );
}

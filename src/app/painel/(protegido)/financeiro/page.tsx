import Link from "next/link";
import { and, asc, desc, eq, gte, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireManager } from "@/lib/auth";
import { addMonths, formatDate, formatMoney, todayISO } from "@/lib/format";
import { CHEQUE, isoParam, labelOf } from "@/lib/manage";
import { PageHead, Quick, Saved, Table, Tabs, Tile } from "../../ui/parts";

const f = schema.financeEntries;
const sum = (list: { amountCents: number }[]) => list.reduce((s, e) => s + e.amountCents, 0);

export default async function FinanceiroPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireManager();
  const csrf = session.csrfToken;
  const sp = await searchParams;
  const aba = ["pagar", "receber", "extrato", "fluxo", "cheques"].includes(sp.aba ?? "") ? sp.aba! : "pagar";
  const today = todayISO();
  const month = today.slice(0, 8) + "01";
  const from = isoParam(sp.de, month);
  const to = isoParam(sp.ate, today);
  const db = await getDb();

  const period = (
    <form className="filter-bar no-print" method="get">
      <input type="hidden" name="aba" value={aba} />
      {sp.sit && <input type="hidden" name="sit" value={sp.sit} />}
      <div className="field"><label htmlFor="de">De</label><input id="de" name="de" type="date" className="input" defaultValue={from} /></div>
      <div className="field"><label htmlFor="ate">Até</label><input id="ate" name="ate" type="date" className="input" defaultValue={to} /></div>
      <button className="btn btn-primary" type="submit">Filtrar</button>
    </form>
  );

  let body: React.ReactNode;
  if (aba === "pagar" || aba === "receber") {
    const paid = sp.sit === "pagas";
    const verb = aba === "pagar" ? "Pagar" : "Receber";
    const rows = await db
      .select({ e: f, contact: schema.contacts.name })
      .from(f)
      .leftJoin(schema.contacts, eq(f.contactId, schema.contacts.id))
      .where(and(eq(f.kind, aba), paid ? and(gte(f.paidDate, from), lte(f.paidDate, to)) : isNull(f.paidDate)))
      .orderBy(paid ? desc(f.paidDate) : asc(f.dueDate), asc(f.id));
    const list = rows.map((r) => r.e);
    body = (
      <>
        <div className="page-actions" style={{ marginBottom: "1rem" }}>
          <Link className="btn btn-ghost btn-sm" href={`/painel/financeiro?aba=${aba}${paid ? "" : "&sit=pagas"}`}>{paid ? "Ver em aberto" : aba === "pagar" ? "Ver pagas" : "Ver recebidas"}</Link>
        </div>
        {paid ? period : (
          <div className="tiles">
            <Tile label="Em aberto" value={formatMoney(sum(list))} note={`${list.length} conta(s)`} />
            <Tile label="Vencidas" value={formatMoney(sum(list.filter((e) => e.dueDate < today)))} />
            <Tile label="Vencem até o fim do mês" value={formatMoney(sum(list.filter((e) => e.dueDate >= today && e.dueDate < addMonths(month, 1))))} />
          </div>
        )}
        <Table
          empty={paid ? "Nada nesse período." : "Nenhuma conta em aberto."}
          head={["Vencimento", "Descrição", "Categoria", aba === "pagar" ? "Fornecedor" : "Cliente", "Forma", "Valor", ""]}
          rows={rows.map(({ e, contact }) => ({
            key: e.id,
            tone: !paid && e.dueDate < today ? "bad" : undefined,
            cells: [
              formatDate(e.dueDate),
              <Link key="d" href={`/painel/ficha/lancamento/${e.id}`}><strong>{e.description}</strong></Link>,
              e.category || "—", contact ?? "—", e.method || "—", formatMoney(e.amountCents),
              <Quick key="q" csrf={csrf} id={e.id} what="pago" value={!paid} label={paid ? "Desfazer" : verb} />,
            ],
          }))}
        />
      </>
    );
  } else if (aba === "extrato") {
    const list = await db.select().from(f).where(and(isNotNull(f.paidDate), gte(f.paidDate, from), lte(f.paidDate, to))).orderBy(asc(f.paidDate), asc(f.id));
    const received = sum(list.filter((e) => e.kind === "receber"));
    const spent = sum(list.filter((e) => e.kind === "pagar"));
    let balance = 0;
    const open = list.filter((e) => !e.reconciled).length;
    body = (
      <>
        {period}
        <div className="tiles">
          <Tile label="Entrou" value={formatMoney(received)} />
          <Tile label="Saiu" value={formatMoney(spent)} />
          <Tile label="Resultado do período" value={formatMoney(received - spent)} />
          <Tile label="A conferir com o banco" value={open} note="marque ao bater com o extrato" />
        </div>
        <Table
          empty="Nenhum movimento nesse período."
          head={["Data", "Descrição", "Forma", "Entrada", "Saída", "Acumulado no período", "Banco"]}
          rows={list.map((e) => {
            balance += e.kind === "receber" ? e.amountCents : -e.amountCents;
            return {
              key: e.id,
              cells: [
                formatDate(e.paidDate), <Link key="d" href={`/painel/ficha/lancamento/${e.id}`}>{e.description}</Link>, e.method || "—",
                e.kind === "receber" ? formatMoney(e.amountCents) : "", e.kind === "pagar" ? formatMoney(e.amountCents) : "", formatMoney(balance),
                <Quick key="q" csrf={csrf} id={e.id} what="conferido" value={!e.reconciled} label={e.reconciled ? "✓ Conferido" : "Conferir"} />,
              ],
            };
          })}
        />
      </>
    );
  } else if (aba === "fluxo") {
    const first = addMonths(month, -5);
    const list = await db.select().from(f).where(or(gte(f.paidDate, first), isNull(f.paidDate)));
    const months = Array.from({ length: 10 }, (_, i) => addMonths(first, i).slice(0, 7));
    const now = month.slice(0, 7);
    const late = list.filter((e) => !e.paidDate && e.dueDate < today);
    body = (
      <>
        <p className="muted">Realizado é o que já foi pago ou recebido. Previsto são as contas em aberto que ainda vão vencer. Vencidas ficam de fora: {formatMoney(sum(late.filter((e) => e.kind === "receber")))} a receber e {formatMoney(sum(late.filter((e) => e.kind === "pagar")))} a pagar.</p>
        <Table
          empty=""
          head={["Mês", "Recebido", "Pago", "Realizado", "Previsto a receber", "Previsto a pagar", "Resultado do mês"]}
          rows={months.map((m) => {
            const part = (kind: string, done: boolean) => sum(list.filter((e) => e.kind === kind && (done ? e.paidDate?.startsWith(m) : !e.paidDate && e.dueDate >= today && e.dueDate.startsWith(m))));
            const [r, p, er, ep] = [part("receber", true), part("pagar", true), part("receber", false), part("pagar", false)];
            return { key: m, cells: [<strong key="m">{m.split("-").reverse().join("/")}{m === now && " (atual)"}</strong>, formatMoney(r), formatMoney(p), formatMoney(r - p), formatMoney(er), formatMoney(ep), <strong key="t">{formatMoney(r - p + er - ep)}</strong>] };
          })}
        />
      </>
    );
  } else {
    const list = await db.select().from(f).where(ne(f.chequeStatus, "")).orderBy(asc(f.dueDate)).limit(300);
    body = (
      <Table
        empty="Nenhum cheque. Para registrar, preencha os campos de cheque em uma conta."
        head={["Bom para", "Número", "Banco", "Descrição", "Valor", "Situação"]}
        rows={list.map((e) => ({
          key: e.id,
          tone: e.chequeStatus === "devolvido" ? "bad" : undefined,
          cells: [formatDate(e.dueDate), e.chequeNumber || "—", e.chequeBank || "—", <Link key="d" href={`/painel/ficha/lancamento/${e.id}`}>{e.description}</Link>, `${e.kind === "pagar" ? "Emitido" : "Recebido"} · ${formatMoney(e.amountCents)}`, <span key="s" className="tag">{labelOf(CHEQUE, e.chequeStatus)}</span>],
        }))}
      />
    );
  }

  return (
    <>
      <PageHead title="Financeiro">
        <Link href="/painel/ficha/lancamento/novo?kind=pagar" className="btn btn-primary btn-sm">+ Conta a pagar</Link>
        <Link href="/painel/ficha/lancamento/novo?kind=receber" className="btn btn-ghost btn-sm">+ Conta a receber</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <Tabs base="/painel/financeiro" current={aba} items={[["pagar", "A pagar"], ["receber", "A receber"], ["extrato", "Extrato e conferência"], ["fluxo", "Fluxo de caixa"], ["cheques", "Cheques"]]} />
      {body}
    </>
  );
}

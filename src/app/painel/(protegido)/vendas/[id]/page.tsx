import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { expenseMap, listSales } from "@/lib/manage";
import { cancelSaleAction } from "../../../gestao";
import ActionForm from "../../../ui/ActionForm";
import { PageHead, Quick, Saved, Table, Tile } from "../../../ui/parts";

export default async function VendaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const id = Number((await params).id);
  // vendedor só abre as próprias vendas
  const r = (await listSales({ canceled: true, sellerId: manager ? undefined : session.user.id })).find((x) => x.sale.id === id);
  if (!r) notFound();
  const { sale } = r;
  const db = await getDb();
  const f = schema.financeEntries;
  const entries = manager ? await db.select().from(f).where(eq(f.saleId, id)).orderBy(asc(f.dueDate), asc(f.id)) : [];
  const spent = manager ? ((await expenseMap()).get(sale.vehicleId) ?? 0) : 0;
  const today = todayISO();
  return (
    <>
      <PageHead title={`${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.yearModel}`} sub={`Venda nº ${id} · ${formatDate(sale.soldOn)} · ${r.client}`}>
        {!sale.canceledAt && (
          <>
            <Link href={`/painel/documentos/contrato?venda=${id}`} className="btn btn-primary btn-sm">Contrato</Link>
            <Link href={`/painel/documentos/recibo?venda=${id}`} className="btn btn-ghost btn-sm">Recibo</Link>
            <Link href={`/painel/documentos/garantia?venda=${id}`} className="btn btn-ghost btn-sm">Garantia</Link>
          </>
        )}
        <Link href={`/painel/veiculos/${sale.vehicleId}`} className="btn btn-ghost btn-sm">Ver veículo</Link>
      </PageHead>
      <Saved show={(await searchParams).salvo} />
      {sale.canceledAt && <div className="alert alert-error">Venda cancelada. Valores já pagos ou recebidos continuam no financeiro: confira se precisam ser devolvidos.</div>}
      <div className="tiles">
        <Tile label="Valor" value={formatMoney(sale.priceCents)} />
        <Tile label="Entrada" value={formatMoney(sale.downCents)} />
        <Tile label="Troca" value={formatMoney(sale.tradeCents)} note={sale.tradeVehicle} />
        <Tile label="Saldo" value={formatMoney(sale.priceCents - sale.downCents - sale.tradeCents)} note={sale.installments ? `${sale.installments}x ${sale.method}` : undefined} />
        <Tile label="Vendedor" value={r.seller ?? "—"} />
        {manager && !sale.canceledAt && (
          <Tile label="Lucro" value={r.cost == null ? "—" : formatMoney(sale.priceCents - r.cost - spent)} note={r.cost == null ? "Informe o custo do veículo" : `custo ${formatMoney(r.cost)} + gastos ${formatMoney(spent)}`} />
        )}
      </div>
      {sale.notes && <p style={{ whiteSpace: "pre-wrap" }}>{sale.notes}</p>}
      {manager && (
        <>
          <h2>Recebimentos e comissão</h2>
          <Table
            empty="Sem contas ligadas a esta venda."
            head={["Descrição", "Vencimento", "Valor", "Situação", ""]}
            rows={entries.map((e) => ({
              key: e.id,
              tone: !e.paidDate && e.dueDate < today ? "bad" : undefined,
              cells: [
                <Link key="d" href={`/painel/ficha/lancamento/${e.id}`}>{e.description}</Link>,
                formatDate(e.dueDate),
                `${e.kind === "pagar" ? "− " : ""}${formatMoney(e.amountCents)}`,
                e.paidDate ? <span className="tag tag-ok">{e.kind === "pagar" ? "Pago" : "Recebido"} {formatDate(e.paidDate)}</span> : "Em aberto",
                <Quick key="q" csrf={session.csrfToken} id={e.id} what="pago" value={!e.paidDate} label={e.paidDate ? "Desfazer" : e.kind === "pagar" ? "Pagar" : "Receber"} />,
              ],
            }))}
          />
          {!sale.canceledAt && (
            <div style={{ marginTop: "2rem" }}>
              <ActionForm compact danger action={cancelSaleAction} csrf={session.csrfToken} hidden={{ id }} submit="Cancelar venda" confirm="Cancelar esta venda? O veículo volta ao estoque e as contas em aberto são apagadas." />
            </div>
          )}
        </>
      )}
    </>
  );
}

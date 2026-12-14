import { and, eq, gte, isNotNull, lte, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireManager } from "@/lib/auth";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { daysInStock, expenseMap, internalMap, isoParam, labelOf, listSales, PURCHASE, STAGES } from "@/lib/manage";
import { adminListVehicles } from "@/lib/vehicles";
import { PageHead, Table, Tile } from "../../ui/parts";
import PrintButton from "../../ui/PrintButton";

const group = <T,>(list: T[], key: (x: T) => string, value: (x: T) => number) => {
  const map = new Map<string, { count: number; total: number }>();
  for (const x of list) {
    const k = key(x);
    const g = map.get(k) ?? { count: 0, total: 0 };
    map.set(k, { count: g.count + 1, total: g.total + value(x) });
  }
  return [...map].sort((a, b) => b[1].total - a[1].total || b[1].count - a[1].count);
};

export default async function RelatoriosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireManager();
  const sp = await searchParams;
  const today = todayISO();
  const from = isoParam(sp.de, today.slice(0, 8) + "01");
  const to = isoParam(sp.ate, today);
  const f = schema.financeEntries;
  const l = schema.leads;
  const db = await getDb();
  const [sales, spent, paid, leads, all, internal] = await Promise.all([
    listSales({ from, to }),
    expenseMap(),
    db.select().from(f).where(and(eq(f.kind, "pagar"), isNotNull(f.paidDate), gte(f.paidDate, from), lte(f.paidDate, to), ne(f.category, PURCHASE))),
    db.select().from(l).where(and(gte(l.createdAt, new Date(`${from}T00:00:00-03:00`)), lte(l.createdAt, new Date(`${to}T23:59:59-03:00`)))),
    adminListVehicles(),
    internalMap(),
  ]);
  const profit = (r: (typeof sales)[number]) => (r.cost == null ? null : r.sale.priceCents - r.cost - (spent.get(r.sale.vehicleId) ?? 0));
  const known = sales.filter((r) => r.cost != null);
  const revenue = sales.reduce((s, r) => s + r.sale.priceCents, 0);
  const stock = all.filter((v) => v.status !== "vendido");
  const avgDays = stock.length ? Math.round(stock.reduce((s, v) => s + daysInStock(v, internal.get(v.id) ?? null), 0) / stock.length) : 0;
  return (
    <>
      <PageHead title="Relatórios" sub={`${formatDate(from)} a ${formatDate(to)}`}>
        <PrintButton />
      </PageHead>
      <form className="filter-bar no-print" method="get">
        <div className="field"><label htmlFor="de">De</label><input id="de" name="de" type="date" className="input" defaultValue={from} /></div>
        <div className="field"><label htmlFor="ate">Até</label><input id="ate" name="ate" type="date" className="input" defaultValue={to} /></div>
        <button className="btn btn-primary" type="submit">Gerar</button>
      </form>
      <div className="tiles">
        <Tile label="Vendas" value={sales.length} note={formatMoney(revenue)} />
        <Tile label="Valor médio por venda" value={formatMoney(sales.length ? Math.round(revenue / sales.length) : null)} />
        <Tile label="Lucro das vendas" value={formatMoney(known.reduce((s, r) => s + profit(r)!, 0))} note={known.length < sales.length ? `${sales.length - known.length} venda(s) sem custo ficaram de fora` : "venda − custo − gastos do carro"} />
        <Tile label="Estoque hoje" value={stock.length} note={`média de ${avgDays} dias no pátio`} />
      </div>
      <h2>Vendas do período</h2>
      <Table
        empty="Nenhuma venda nesse período."
        head={["Data", "Veículo", "Cliente", "Vendedor", "Valor", "Custo", "Gastos", "Lucro"]}
        rows={sales.map((r) => ({ key: r.sale.id, cells: [formatDate(r.sale.soldOn), `${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.yearModel}`, r.client, r.seller ?? "—", formatMoney(r.sale.priceCents), formatMoney(r.cost), formatMoney(spent.get(r.sale.vehicleId) ?? 0), formatMoney(profit(r))] }))}
      />
      <div className="split">
        <section>
          <h2>Por vendedor</h2>
          <Table empty="Sem vendas." head={["Vendedor", "Vendas", "Total"]} rows={group(sales, (r) => r.seller ?? "Não informado", (r) => r.sale.priceCents).map(([k, g]) => ({ key: k, cells: [k, g.count, formatMoney(g.total)] }))} />
        </section>
        <section>
          <h2>Despesas pagas por categoria</h2>
          <Table empty="Sem despesas pagas." head={["Categoria", "Contas", "Total"]} rows={group(paid, (e) => e.category || "Sem categoria", (e) => e.amountCents).map(([k, g]) => ({ key: k, cells: [k, g.count, formatMoney(g.total)] }))} />
        </section>
        <section>
          <h2>Origem dos atendimentos</h2>
          <Table empty="Sem atendimentos." head={["Origem", "Atendimentos", "Vendidos"]} rows={group(leads, (x) => x.source || "Não informada", (x) => (x.stage === "ganho" ? 1 : 0)).map(([k, g]) => ({ key: k, cells: [k, g.count, g.total] }))} />
        </section>
        <section>
          <h2>Atendimentos por etapa</h2>
          <Table empty="Sem atendimentos." head={["Etapa", "Quantidade"]} rows={group(leads, (x) => labelOf(STAGES, x.stage), () => 1).map(([k, g]) => ({ key: k, cells: [k, g.count] }))} />
        </section>
      </div>
      <div className="no-print">
        <h2>Exportar para Excel (CSV)</h2>
        <div className="page-actions">
          {[["estoque", "Estoque completo"], ["vendas", "Vendas do período"], ["financeiro", "Financeiro do período"], ["contatos", "Clientes e fornecedores"]].map(([k, t]) => (
            <a key={k} className="btn btn-ghost btn-sm" href={`/api/admin/export?tipo=${k}&de=${from}&ate=${to}`}>{t}</a>
          ))}
        </div>
      </div>
    </>
  );
}

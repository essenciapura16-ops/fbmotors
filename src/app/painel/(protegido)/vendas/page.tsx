import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { isoParam, listSales } from "@/lib/manage";
import { PageHead, Table } from "../../ui/parts";

export default async function VendasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const sp = await searchParams;
  const today = todayISO();
  const from = isoParam(sp.de, today.slice(0, 4) + "-01-01");
  const to = isoParam(sp.ate, today);
  const rows = await listSales({ from, to, sellerId: manager ? undefined : session.user.id, canceled: true });
  const valid = rows.filter((r) => !r.sale.canceledAt);
  return (
    <>
      <PageHead title={manager ? "Vendas" : "Minhas vendas"} sub={`${valid.length} venda(s) · ${formatMoney(valid.reduce((s, r) => s + r.sale.priceCents, 0))}`}>
        <Link href="/painel/vendas/nova" className="btn btn-primary btn-sm">+ Registrar venda</Link>
      </PageHead>
      <form className="filter-bar" method="get">
        <div className="field"><label htmlFor="de">De</label><input id="de" name="de" type="date" className="input" defaultValue={from} /></div>
        <div className="field"><label htmlFor="ate">Até</label><input id="ate" name="ate" type="date" className="input" defaultValue={to} /></div>
        <button className="btn btn-primary" type="submit">Filtrar</button>
      </form>
      <Table
        empty="Nenhuma venda nesse período."
        head={["Data", "Veículo", "Cliente", "Vendedor", "Valor", ""]}
        rows={rows.map((r) => ({
          key: r.sale.id,
          tone: r.sale.canceledAt ? "off" : undefined,
          cells: [
            formatDate(r.sale.soldOn), `${r.vehicle.brand} ${r.vehicle.model} ${r.vehicle.yearModel}`, r.client, r.seller ?? "—",
            <>{formatMoney(r.sale.priceCents)} {r.sale.canceledAt && <span className="tag tag-bad">Cancelada</span>}</>,
            <Link key="l" href={`/painel/vendas/${r.sale.id}`} className="btn btn-ghost btn-sm">Abrir</Link>,
          ],
        }))}
      />
    </>
  );
}

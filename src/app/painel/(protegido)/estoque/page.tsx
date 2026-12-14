import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatKm, formatMoney, formatPrice, yearLabel } from "@/lib/format";
import { daysInStock, expenseMap, internalMap } from "@/lib/manage";
import { thumbOf } from "@/lib/thumb";
import { adminListVehicles } from "@/lib/vehicles";
import { PageHead, Table } from "../../ui/parts";

const STATUS: Record<string, string> = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido" };

export default async function EstoquePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const sp = await searchParams;
  const [all, internal, expenses] = await Promise.all([adminListVehicles(), internalMap(), manager ? expenseMap() : new Map<number, number>()]);
  const q = (sp.q ?? "").trim().toLowerCase();
  const compact = q.replace(/[^a-z0-9]/g, "");
  const minDays = Number(sp.dias) || 0;
  const status = sp.status ?? "estoque";

  const list = all
    .map((v) => ({ v, i: internal.get(v.id) ?? null, days: daysInStock(v, internal.get(v.id) ?? null) }))
    .filter(({ v, i, days }) => {
      if (status === "estoque" ? v.status === "vendido" : status !== "todos" && v.status !== status) return false;
      if (sp.site === "sim" && !v.published) return false;
      if (sp.site === "nao" && v.published) return false;
      if (sp.origem && (i?.origin ?? "loja") !== sp.origem) return false;
      if (minDays && days < minDays) return false;
      if (!q) return true;
      const codes = [i?.plate, i?.chassis, i?.renavam].join(" ").toLowerCase();
      return `${v.brand} ${v.model} ${v.version} ${v.yearModel} ${v.color}`.toLowerCase().includes(q) || (compact.length > 2 && codes.includes(compact));
    });
  if (sp.ordem === "dias") list.sort((a, b) => b.days - a.days);
  else if (sp.ordem === "preco") list.sort((a, b) => (b.v.priceCents ?? 0) - (a.v.priceCents ?? 0));
  else if (sp.ordem !== "recentes") list.sort((a, b) => `${a.v.brand} ${a.v.model}`.localeCompare(`${b.v.brand} ${b.v.model}`, "pt-BR"));

  const select = (name: string, label: string, value: string | undefined, options: [string, string][]) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select id={name} name={name} className="input" defaultValue={value ?? ""}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );

  return (
    <>
      <PageHead title="Estoque" sub={`${list.length} veículo(s) nesta busca`}>
        <Link href="/painel/veiculos/novo" className="btn btn-primary btn-sm">+ Novo veículo</Link>
      </PageHead>
      {sp.excluido && <div className="alert alert-ok">Veículo excluído.</div>}
      <form className="filter-bar" method="get">
        <div className="field grow">
          <label htmlFor="q">Buscar</label>
          <input id="q" name="q" className="input" defaultValue={sp.q} maxLength={60} placeholder="Modelo, cor, placa, chassi ou Renavam" />
        </div>
        {select("status", "Situação", status, [["estoque", "Em estoque"], ["disponivel", "Disponível"], ["reservado", "Reservado"], ["vendido", "Vendido"], ["todos", "Todos"]])}
        {select("site", "Site", sp.site, [["", "Todos"], ["sim", "No site"], ["nao", "Fora do site"]])}
        {select("origem", "Origem", sp.origem, [["", "Todas"], ["loja", "Da loja"], ["consignado", "Consignado"]])}
        <div className="field">
          <label htmlFor="dias">Mínimo de dias no pátio</label>
          <input id="dias" name="dias" type="number" min={0} className="input" defaultValue={sp.dias} placeholder="Ex.: 60" />
        </div>
        {select("ordem", "Ordenar", sp.ordem, [["", "Marca e modelo"], ["dias", "Mais tempo no pátio"], ["preco", "Maior preço"], ["recentes", "Alterados por último"]])}
        <button className="btn btn-primary" type="submit">Filtrar</button>
      </form>
      <Table
        empty="Nenhum veículo com esses filtros."
        head={["Foto", "Veículo", "Placa", "Ano", "Km", "Origem", "Pátio", ...(manager ? ["Custo total"] : []), "Preço", "Situação", ""]}
        rows={list.map(({ v, i, days }) => ({
          key: v.id,
          cells: [
            // eslint-disable-next-line @next/next/no-img-element
            v.photos[0] ? <img src={thumbOf(v.photos[0].url)} alt="" loading="lazy" /> : <span className="muted">Sem foto</span>,
            <><Link href={`/painel/veiculos/${v.id}`}><strong>{v.brand} {v.model}</strong></Link><div className="muted">{v.version} {v.color && `· ${v.color}`}</div></>,
            i?.plate || "—",
            yearLabel(v),
            formatKm(v.km),
            i?.origin === "consignado" ? "Consignado" : "Loja",
            v.status === "vendido" ? "—" : `${days} dias`,
            ...(manager ? [i?.costCents == null ? "—" : formatMoney(i.costCents + (expenses.get(v.id) ?? 0))] : []),
            formatPrice(v.priceCents),
            <><span className={v.status === "disponivel" ? "tag tag-ok" : "tag"}>{STATUS[v.status]}</span>{v.status !== "vendido" && !v.published && <span className="tag">Fora do site</span>}</>,
            <div key="a" className="cell-actions">
              <Link href={`/painel/veiculos/${v.id}`} className="btn btn-ghost btn-sm">Abrir</Link>
              {v.status !== "vendido" && <Link href={`/painel/vendas/nova?veiculo=${v.id}`} className="btn btn-ghost btn-sm">Vender</Link>}
            </div>,
          ],
        }))}
      />
    </>
  );
}

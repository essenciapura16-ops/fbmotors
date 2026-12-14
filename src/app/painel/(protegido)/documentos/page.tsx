import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { contactOptions, listSales, vehicleOptions, type Option } from "@/lib/manage";
import { PageHead } from "../../ui/parts";

const select = (name: string, label: string, options: Option[], id: string) => (
  <div className="field grow">
    <label htmlFor={id}>{label}</label>
    <select id={id} name={name} className="input" required defaultValue="">
      <option value="" disabled>Escolha</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);

export default async function DocumentosPage() {
  const session = await requireAdmin();
  const [sales, vehicles, contacts] = await Promise.all([listSales({ sellerId: session.user.role === "admin" ? undefined : session.user.id }), vehicleOptions(), contactOptions()]);
  const saleOptions = sales.map((r): Option => [String(r.sale.id), `${formatDate(r.sale.soldOn)} · ${r.vehicle.brand} ${r.vehicle.model} · ${r.client}`]);
  return (
    <>
      <PageHead title="Documentos" sub="Preenchidos com os dados do painel. Dá para ajustar o texto na tela antes de imprimir ou salvar em PDF." />
      <div className="alert" style={{ background: "var(--surface-2)" }}>
        São modelos básicos. Peça a revisão de um advogado antes de usar com clientes.
      </div>
      <h2>De uma venda</h2>
      <form className="panel filter-bar" method="get" action="/painel/documentos/contrato">
        {select("venda", "Venda", saleOptions, "venda")}
        <button className="btn btn-primary btn-sm" type="submit">Contrato</button>
        <button className="btn btn-ghost btn-sm" type="submit" formAction="/painel/documentos/recibo">Recibo</button>
        <button className="btn btn-ghost btn-sm" type="submit" formAction="/painel/documentos/garantia">Garantia</button>
      </form>
      <h2>De um veículo e uma pessoa</h2>
      <form className="panel filter-bar" method="get" action="/painel/documentos/test-drive">
        {select("veiculo", "Veículo", vehicles, "veiculo")}
        {select("cliente", "Cliente ou dono", contacts, "cliente")}
        <button className="btn btn-primary btn-sm" type="submit">Test-drive</button>
        <button className="btn btn-ghost btn-sm" type="submit" formAction="/painel/documentos/consignacao">Consignação</button>
      </form>
    </>
  );
}

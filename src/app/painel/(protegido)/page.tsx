import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { yearLabel } from "@/lib/format";
import { thumbOf } from "@/lib/thumb";
import { adminListVehicles, formatKm, formatPrice } from "@/lib/vehicles";

const STATUS: Record<string, string> = { disponivel: "Disponível", reservado: "Reservado", vendido: "Vendido" };

export default async function PainelHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await adminListVehicles();

  return (
    <>
      <div className="section-head">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>Estoque</h1>
          <p>
            {list.length} veículo(s) cadastrados · {list.filter((v) => v.published && v.status !== "vendido").length} visíveis
            no site
          </p>
        </div>
        <Link href="/painel/veiculos/novo" className="btn btn-primary">
          + Novo veículo
        </Link>
      </div>
      {sp.excluido && <div className="alert alert-ok">Veículo excluído.</div>}

      {list.length === 0 ? (
        <div className="empty">Nenhum veículo cadastrado ainda.</div>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Veículo</th>
                <th>Ano</th>
                <th>Km</th>
                <th>Preço</th>
                <th>Situação</th>
                <th>No site</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((v) => (
                <tr key={v.id}>
                  <td>
                    {v.photos[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbOf(v.photos[0].url)} alt="" loading="lazy" />
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td>
                    <strong>
                      {v.brand} {v.model}
                    </strong>
                    <div className="muted" style={{ fontSize: "0.82rem" }}>
                      {v.version}
                    </div>
                  </td>
                  <td>
                    {yearLabel(v)}
                  </td>
                  <td>{formatKm(v.km)}</td>
                  <td>{formatPrice(v.priceCents)}</td>
                  <td>{STATUS[v.status]}</td>
                  <td>{v.published ? (v.featured ? "Sim · destaque" : "Sim") : "Não"}</td>
                  <td>
                    <Link href={`/painel/veiculos/${v.id}`} className="btn btn-ghost btn-sm">
                      Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

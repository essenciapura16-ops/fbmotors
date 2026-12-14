import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getSettings, internalMap, pendencies } from "@/lib/manage";
import { adminListVehicles } from "@/lib/vehicles";
import { PageHead, Table } from "../../ui/parts";

export default async function PendenciasPage() {
  const session = await requireAdmin();
  const [all, internal, settings] = await Promise.all([adminListVehicles(), internalMap(), getSettings()]);
  const rows = all
    .filter((v) => v.status !== "vendido")
    .map((v) => ({ v, plate: internal.get(v.id)?.plate, list: pendencies(v, internal.get(v.id) ?? null, session.user.role === "admin", settings.stockLimit) }))
    .filter((r) => r.list.length > 0)
    .sort((a, b) => b.list.length - a.list.length);
  return (
    <>
      <PageHead title="Pendências" sub="O que falta em cada veículo do estoque. Quem tem mais pendências aparece primeiro." />
      <p>
        Consultas oficiais: <a href="https://www.detran.sc.gov.br/" target="_blank" rel="noopener noreferrer">DETRAN/SC ↗</a> ·{" "}
        <a href="https://veiculos.fipe.org.br/" target="_blank" rel="noopener noreferrer">Tabela FIPE ↗</a>
      </p>
      <Table
        empty="Nenhuma pendência. Tudo em dia!"
        head={["Veículo", "Placa", "Pendências", ""]}
        rows={rows.map((r) => ({
          key: r.v.id,
          cells: [
            <strong key="n">{r.v.brand} {r.v.model} {r.v.yearModel}</strong>,
            r.plate || "—",
            r.list.map((p) => <span key={p} className={/problema|pátio|pendente/.test(p) ? "tag tag-bad" : "tag"}>{p}</span>),
            <Link key="l" href={`/painel/veiculos/${r.v.id}?aba=interno`} className="btn btn-ghost btn-sm">Resolver</Link>,
          ],
        }))}
      />
    </>
  );
}

import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatMoney } from "@/lib/format";
import { APPRAISAL, labelOf } from "@/lib/manage";
import { PageHead, Phone, Saved, Table } from "../../ui/parts";

export default async function AvaliacoesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await getDb();
  const rows = await db.select().from(schema.appraisals).orderBy(desc(schema.appraisals.id)).limit(300);
  return (
    <>
      <PageHead title="Avaliações" sub="Carros de clientes oferecidos para compra ou troca.">
        <a href="https://veiculos.fipe.org.br/" target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Tabela FIPE ↗</a>
        <Link href="/painel/ficha/avaliacao/novo" className="btn btn-primary btn-sm">+ Nova avaliação</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <Table
        empty="Nenhuma avaliação registrada."
        head={["Veículo", "Dono", "Pedem", "FIPE", "Reparos", "Nossa oferta", "Situação"]}
        rows={rows.map((r) => ({
          key: r.id,
          cells: [
            <><Link href={`/painel/ficha/avaliacao/${r.id}`}><strong>{r.vehicle}</strong></Link><div className="muted">{[r.year, r.plate].filter(Boolean).join(" · ")}</div></>,
            <>{r.ownerName || "—"}<div><Phone value={r.ownerPhone} /></div></>,
            formatMoney(r.askingCents), formatMoney(r.fipeCents), formatMoney(r.repairCents), formatMoney(r.offerCents),
            <span key="s" className={r.status === "comprado" ? "tag tag-ok" : "tag"}>{labelOf(APPRAISAL, r.status)}</span>,
          ],
        }))}
      />
    </>
  );
}

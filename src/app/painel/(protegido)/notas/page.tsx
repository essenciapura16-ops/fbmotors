import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireManager } from "@/lib/auth";
import { formatDate, formatMoney } from "@/lib/format";
import { PageHead, Saved, Table } from "../../ui/parts";

export default async function NotasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireManager();
  const sp = await searchParams;
  const n = schema.invoices;
  const db = await getDb();
  const rows = await db
    .select({ n, contact: schema.contacts.name, brand: schema.vehicles.brand, model: schema.vehicles.model })
    .from(n)
    .leftJoin(schema.contacts, eq(n.contactId, schema.contacts.id))
    .leftJoin(schema.vehicles, eq(n.vehicleId, schema.vehicles.id))
    .orderBy(desc(n.issuedOn), desc(n.id))
    .limit(300);
  return (
    <>
      <PageHead title="Notas fiscais" sub="Registro das notas emitidas e recebidas.">
        <a href="https://www.nfe.fazenda.gov.br/portal/principal.aspx" target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">Consultar NF-e ↗</a>
        <Link href="/painel/ficha/nota/novo" className="btn btn-primary btn-sm">+ Registrar nota</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <div className="alert" style={{ background: "var(--surface-2)" }}>
        Esta tela <strong>não emite</strong> NF-e. A emissão continua no emissor atual; aqui ficam o número e a chave, ligados ao veículo e ao cliente.
      </div>
      <Table
        empty="Nenhuma nota registrada."
        head={["Emissão", "Número", "Tipo", "Cliente / fornecedor", "Veículo", "Valor", "Chave"]}
        rows={rows.map((r) => ({
          key: r.n.id,
          cells: [formatDate(r.n.issuedOn), <Link key="n" href={`/painel/ficha/nota/${r.n.id}`}><strong>{r.n.number}</strong></Link>, r.n.kind === "saida" ? "Saída" : "Entrada", r.contact ?? "—", r.brand ? `${r.brand} ${r.model}` : "—", formatMoney(r.n.amountCents), <small key="k">{r.n.accessKey || "—"}</small>],
        }))}
      />
    </>
  );
}

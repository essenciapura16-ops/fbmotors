import Link from "next/link";
import { and, asc, desc, eq, gte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { addDays, formatDate, todayISO } from "@/lib/format";
import { PageHead, Quick, Saved, Table, Tabs } from "../../ui/parts";

export default async function AgendaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const done = sp.aba === "feitos";
  const a = schema.appointments;
  const today = todayISO();
  const db = await getDb();
  const rows = await db
    .select({ a, contact: schema.contacts.name, brand: schema.vehicles.brand, model: schema.vehicles.model, owner: schema.adminUsers.name })
    .from(a)
    .leftJoin(schema.contacts, eq(a.contactId, schema.contacts.id))
    .leftJoin(schema.vehicles, eq(a.vehicleId, schema.vehicles.id))
    .leftJoin(schema.adminUsers, eq(a.ownerId, schema.adminUsers.id))
    .where(and(eq(a.done, done), done ? gte(a.day, addDays(today, -90)) : undefined))
    .orderBy(done ? desc(a.day) : asc(a.day), asc(a.time))
    .limit(300);
  return (
    <>
      <PageHead title="Agenda" sub="Visitas, test-drives, entregas e serviços.">
        <Link href="/painel/ficha/compromisso/novo" className="btn btn-primary btn-sm">+ Novo compromisso</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <Tabs base="/painel/agenda" current={done ? "feitos" : "abertos"} items={[["abertos", "A fazer"], ["feitos", "Concluídos (90 dias)"]]} />
      <Table
        empty={done ? "Nada concluído nesse período." : "Agenda livre."}
        head={["Data", "Compromisso", "Cliente", "Veículo", "Responsável", ""]}
        rows={rows.map((r) => ({
          key: r.a.id,
          tone: !done && r.a.day < today ? "bad" : undefined,
          cells: [
            <><strong>{formatDate(r.a.day)}</strong> {r.a.time}</>,
            <Link key="t" href={`/painel/ficha/compromisso/${r.a.id}`}>{r.a.title}</Link>,
            r.contact ?? "—", r.brand ? `${r.brand} ${r.model}` : "—", r.owner ?? "—",
            <Quick key="q" csrf={session.csrfToken} id={r.a.id} what="feito" value={!done} label={done ? "Reabrir" : "Concluir"} />,
          ],
        }))}
      />
    </>
  );
}

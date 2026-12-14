import Link from "next/link";
import { and, desc, eq, notInArray, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { formatDate, todayISO } from "@/lib/format";
import { STAGES } from "@/lib/manage";
import { leadStageAction } from "../../gestao";
import { PageHead, Phone, Saved } from "../../ui/parts";

export default async function CrmPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const mine = sp.meus === "1";
  const db = await getDb();
  const l = schema.leads;
  const rows = await db
    .select({ lead: l, brand: schema.vehicles.brand, model: schema.vehicles.model, owner: schema.adminUsers.name })
    .from(l)
    .leftJoin(schema.vehicles, eq(l.vehicleId, schema.vehicles.id))
    .leftJoin(schema.adminUsers, eq(l.ownerId, schema.adminUsers.id))
    // encerrados só dos últimos 60 dias, para o quadro não crescer para sempre
    .where(and(mine ? eq(l.ownerId, session.user.id) : undefined, or(notInArray(l.stage, ["ganho", "perdido"]), sql`${l.createdAt} > now() - interval '60 days'`)))
    .orderBy(sql`${l.nextContact} asc nulls last`, desc(l.id));
  const today = todayISO();
  return (
    <>
      <PageHead title="CRM" sub="Cada cliente interessado, da primeira conversa até a venda. Encerrados há mais de 60 dias saem do quadro.">
        <Link href={mine ? "/painel/crm" : "/painel/crm?meus=1"} className="btn btn-ghost btn-sm">{mine ? "Ver todos" : "Só os meus"}</Link>
        <Link href="/painel/ficha/lead/novo" className="btn btn-primary btn-sm">+ Novo atendimento</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <div className="board">
        {STAGES.map(([stage, label]) => {
          const own = rows.filter((r) => r.lead.stage === stage);
          return (
            <section key={stage} className="board-col" aria-label={label}>
              <h2>{label} ({own.length})</h2>
              {own.map(({ lead, brand, model, owner }) => (
                <article key={lead.id} className="lead-card">
                  <Link href={`/painel/ficha/lead/${lead.id}`}><strong>{lead.name}</strong></Link>
                  <div><Phone value={lead.phone} /></div>
                  {brand && <div>{brand} {model}</div>}
                  <div className="muted">{owner ?? "Sem responsável"}{lead.source && ` · ${lead.source}`}</div>
                  {lead.nextContact && !["ganho", "perdido"].includes(stage) && (
                    <span className={lead.nextContact <= today ? "tag tag-bad" : "tag"}>Retornar {formatDate(lead.nextContact)}</span>
                  )}
                  <form action={leadStageAction} className="lead-move">
                    <input type="hidden" name="csrf" value={session.csrfToken} />
                    <input type="hidden" name="id" value={lead.id} />
                    <select name="stage" defaultValue={stage} aria-label={`Etapa de ${lead.name}`}>
                      {STAGES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                    </select>
                    <button className="btn btn-ghost btn-sm" type="submit">Mover</button>
                  </form>
                </article>
              ))}
              {own.length === 0 && <p className="muted publish-hint">Vazio</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}

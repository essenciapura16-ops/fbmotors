import Link from "next/link";
import { and, asc, eq, isNull, lte, notInArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { addDays, formatDate, formatMoney, formatPrice, todayISO } from "@/lib/format";
import { daysInStock, getSettings, internalMap, listSales } from "@/lib/manage";
import { adminListVehicles } from "@/lib/vehicles";
import { PageHead, Phone, Quick, Tile } from "../ui/parts";

export default async function PainelHome() {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const csrf = session.csrfToken;
  const today = todayISO();
  const db = await getDb();
  const { leads, appointments, contacts, financeEntries: f } = schema;
  const [all, internal, settings, openLeads, agenda, clients, sales, bills] = await Promise.all([
    adminListVehicles(),
    internalMap(),
    getSettings(),
    db.select().from(leads).where(notInArray(leads.stage, ["ganho", "perdido"])).orderBy(asc(leads.nextContact)),
    db.select().from(appointments).where(and(eq(appointments.done, false), lte(appointments.day, addDays(today, 7)))).orderBy(asc(appointments.day), asc(appointments.time)).limit(10),
    db.select().from(contacts).where(eq(contacts.kind, "cliente")),
    listSales({ from: today.slice(0, 8) + "01", to: today, sellerId: manager ? undefined : session.user.id }),
    manager
      ? db.select().from(f).where(and(isNull(f.paidDate), lte(f.dueDate, addDays(today, 7)))).orderBy(asc(f.dueDate)).limit(50)
      : Promise.resolve([]),
  ]);
  const stock = all.filter((v) => v.status !== "vendido");
  const stuck = stock.filter((v) => daysInStock(v, internal.get(v.id) ?? null) > settings.stockLimit).length;
  const callbacks = openLeads.filter((l) => l.nextContact && l.nextContact <= today);
  // ordem dentro da semana, inclusive na virada do ano
  const week = Array.from({ length: 8 }, (_, i) => addDays(today, i).slice(5));
  const birthdays = clients
    .map((c) => ({ c, at: c.birthDate ? week.indexOf(c.birthDate.slice(5)) : -1 }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at);

  return (
    <>
      <PageHead title={`Olá, ${session.user.name.split(" ")[0]}`} sub={formatDate(today)}>
        <Link href="/painel/veiculos/novo" className="btn btn-primary btn-sm">+ Veículo</Link>
        <Link href="/painel/ficha/lead/novo" className="btn btn-ghost btn-sm">+ Atendimento</Link>
        <Link href="/painel/vendas/nova" className="btn btn-ghost btn-sm">+ Venda</Link>
      </PageHead>
      <div className="tiles">
        <Tile href="/painel/estoque" label="Em estoque" value={stock.length} note={`${stock.filter((v) => v.published).length} no site`} />
        {manager && <Tile href="/painel/precos" label="Valor do estoque" value={formatPrice(stock.reduce((s, v) => s + (v.priceCents ?? 0), 0))} note="pelo preço de venda" />}
        <Tile href="/painel/vendas" label={manager ? "Vendas no mês" : "Minhas vendas no mês"} value={sales.length} note={formatPrice(sales.reduce((s, r) => s + r.sale.priceCents, 0))} />
        <Tile href="/painel/crm" label="Atendimentos abertos" value={openLeads.length} note={`${callbacks.length} para retornar hoje`} />
        <Tile href={`/painel/estoque?dias=${settings.stockLimit + 1}&ordem=dias`} label={`Mais de ${settings.stockLimit} dias no pátio`} value={stuck} />
      </div>
      <div className="split">
        <section>
          <h2>Agenda dos próximos 7 dias</h2>
          {agenda.length === 0 ? <p className="muted">Nada marcado. <Link href="/painel/ficha/compromisso/novo">Marcar compromisso</Link></p> : (
            <ul className="plain-list">
              {agenda.map((a) => (
                <li key={a.id}>
                  <Link href={`/painel/ficha/compromisso/${a.id}`}><strong>{formatDate(a.day)} {a.time}</strong> {a.title}</Link>{" "}
                  {a.day < today && <span className="tag tag-bad">Atrasado</span>}
                  <Quick csrf={csrf} id={a.id} what="feito" value label="Concluir" />
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2>Clientes para retornar</h2>
          {callbacks.length === 0 ? <p className="muted">Nenhum retorno pendente.</p> : (
            <ul className="plain-list">
              {callbacks.slice(0, 10).map((l) => (
                <li key={l.id}><Link href={`/painel/ficha/lead/${l.id}`}><strong>{l.name}</strong></Link> · <Phone value={l.phone} /> · desde {formatDate(l.nextContact)}</li>
              ))}
            </ul>
          )}
        </section>
        {manager && (
          <section>
            <h2>Contas vencidas ou vencendo em 7 dias</h2>
            {bills.length === 0 ? <p className="muted">Nenhuma conta nesse período.</p> : (
              <ul className="plain-list">
                {bills.slice(0, 10).map((b) => (
                  <li key={b.id}>
                    <Link href={`/painel/ficha/lancamento/${b.id}`}>{b.kind === "pagar" ? "Pagar" : "Receber"} <strong>{formatMoney(b.amountCents)}</strong> · {b.description}</Link>{" "}
                    <span className={b.dueDate < today ? "tag tag-bad" : "tag"}>{formatDate(b.dueDate)}</span>
                  </li>
                ))}
              </ul>
            )}
            {bills.length > 10 && <Link href="/painel/financeiro">Ver todas</Link>}
          </section>
        )}
        <section>
          <h2>Aniversariantes da semana</h2>
          {birthdays.length === 0 ? <p className="muted">Nenhum cliente com aniversário nesta semana.</p> : (
            <ul className="plain-list">
              {birthdays.map(({ c }) => <li key={c.id}><strong>{formatDate(c.birthDate).slice(0, 5)}</strong> {c.name} · <Phone value={c.phone} /></li>)}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

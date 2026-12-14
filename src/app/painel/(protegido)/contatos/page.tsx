import Link from "next/link";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { onlyDigits } from "@/lib/br";
import { formatDate, formatMoney, todayISO } from "@/lib/format";
import { likeEscape } from "@/lib/vehicles";
import { PageHead, Phone, Saved, Table } from "../../ui/parts";

const MONTHS = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export default async function ContatosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { user } = await requireAdmin();
  const sp = await searchParams;
  const tipo = sp.tipo === "fornecedor" || sp.tipo === "aniversariantes" ? sp.tipo : "cliente";
  const supplier = tipo === "fornecedor";
  const month = Number(sp.mes) >= 1 && Number(sp.mes) <= 12 ? Math.trunc(Number(sp.mes)) : Number(todayISO().slice(5, 7));
  const c = schema.contacts;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const digits = onlyDigits(q);
  const db = await getDb();
  const rows = await db
    .select()
    .from(c)
    .where(
      and(
        eq(c.kind, tipo === "fornecedor" ? "fornecedor" : "cliente"),
        tipo === "aniversariantes" ? sql`extract(month from ${c.birthDate}) = ${month}` : undefined,
        q ? or(ilike(c.name, `%${likeEscape(q)}%`), supplier ? ilike(c.service, `%${likeEscape(q)}%`) : undefined, digits.length > 2 ? or(ilike(c.phone, `%${digits}%`), ilike(c.document, `%${digits}%`)) : undefined) : undefined,
      ),
    )
    .orderBy(...(tipo === "aniversariantes" ? [sql`extract(day from ${c.birthDate})`] : [asc(c.name)]))
    .limit(300);
  const tab = (key: string, label: string) => <Link href={`/painel/contatos?tipo=${key}`} aria-current={key === tipo ? "page" : undefined}>{label}</Link>;
  return (
    <>
      <PageHead title="Clientes e fornecedores" sub={`${rows.length}${rows.length === 300 ? "+" : ""} cadastro(s)`}>
        <Link href={`/painel/ficha/contato/novo?kind=${tipo === "fornecedor" ? "fornecedor" : "cliente"}`} className="btn btn-primary btn-sm">+ Novo {tipo === "fornecedor" ? "fornecedor" : "cliente"}</Link>
      </PageHead>
      <Saved show={sp.salvo} />
      <nav className="admin-tabs" aria-label="Seções">{tab("cliente", "Clientes")}{tab("fornecedor", "Fornecedores")}{tab("aniversariantes", "Aniversariantes")}</nav>
      <form className="filter-bar" method="get">
        <input type="hidden" name="tipo" value={tipo} />
        <div className="field grow"><label htmlFor="q">Buscar</label><input id="q" name="q" className="input" defaultValue={q} maxLength={60} placeholder={supplier ? "Nome, serviço, telefone ou CNPJ" : "Nome, telefone ou CPF/CNPJ"} /></div>
        {tipo === "aniversariantes" && (
          <div className="field"><label htmlFor="mes">Mês</label><select id="mes" name="mes" className="input" defaultValue={month}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
        )}
        <button className="btn btn-primary" type="submit">Buscar</button>
      </form>
      <Table
        empty="Nenhum cadastro encontrado."
        head={supplier ? ["Nome", "Serviço", "Valor", "Telefone", ""] : ["Nome", "Telefone", "E-mail", "Cidade", "Aniversário", ""]}
        rows={rows.map((r) => ({
          key: r.id,
          cells: supplier ? [
            <strong key="n">{r.name}</strong>, r.service || "—", formatMoney(r.serviceCents), <Phone key="p" value={r.phone} />,
            <div key="e" className="page-actions">
              {user.role === "admin" && <Link href={`/painel/ficha/lancamento/novo?kind=pagar&contactId=${r.id}`} className="btn btn-primary btn-sm">Lançar serviço</Link>}
              <Link href={`/painel/ficha/contato/${r.id}`} className="btn btn-ghost btn-sm">Abrir</Link>
            </div>,
          ] : [<strong key="n">{r.name}</strong>, <Phone key="p" value={r.phone} />, r.email || "—", r.city || "—", r.birthDate ? formatDate(r.birthDate).slice(0, 5) : "—", <Link key="e" href={`/painel/ficha/contato/${r.id}`} className="btn btn-ghost btn-sm">Abrir</Link>],
        }))}
      />
    </>
  );
}

import { asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireManager } from "@/lib/auth";
import { createUserAction, updateUserAction } from "../../gestao";
import ActionForm from "../../ui/ActionForm";
import { Fields, PageHead, Table } from "../../ui/parts";

export default async function UsuariosPage() {
  const session = await requireManager();
  const csrf = session.csrfToken;
  const u = schema.adminUsers;
  const db = await getDb();
  const rows = await db.select({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active }).from(u).orderBy(asc(u.name));
  return (
    <>
      <PageHead title="Usuários" sub="Vendedor não vê custos, financeiro, notas, relatórios nem usuários, e só enxerga as próprias vendas." />
      <Table
        empty=""
        head={["Nome", "E-mail", "Função", "Acesso", ""]}
        rows={rows.map((r) => ({
          key: r.id,
          tone: r.active ? undefined : "off",
          cells: [
            r.name, r.email, r.role === "admin" ? "Administrador" : "Vendedor",
            <span key="s" className={r.active ? "tag tag-ok" : "tag tag-bad"}>{r.active ? "Liberado" : "Bloqueado"}</span>,
            r.id === session.user.id ? <span className="muted">Você</span> : (
              <div className="cell-actions" style={{ flexWrap: "wrap" }}>
                <ActionForm compact action={updateUserAction} csrf={csrf} hidden={{ id: r.id, what: r.role === "admin" ? "vendedor" : "admin" }} submit={r.role === "admin" ? "Tornar vendedor" : "Tornar administrador"} confirm={`Mudar a função de ${r.name}?`} />
                <ActionForm compact action={updateUserAction} csrf={csrf} hidden={{ id: r.id, what: r.active ? "desativar" : "ativar" }} submit={r.active ? "Bloquear" : "Liberar"} confirm={`${r.active ? "Bloquear" : "Liberar"} o acesso de ${r.name}?`} />
                <ActionForm compact action={updateUserAction} csrf={csrf} hidden={{ id: r.id, what: "senha" }} submit="Nova senha" confirm={`Gerar nova senha para ${r.name}? A atual deixa de funcionar.`} />
              </div>
            ),
          ],
        }))}
      />
      <h2>Novo usuário</h2>
      <ActionForm action={createUserAction} csrf={csrf} submit="Criar usuário">
        <Fields fields={[
          { name: "name", label: "Nome", required: true, max: 80 },
          { name: "email", label: "E-mail", type: "email", required: true, max: 254 },
          { name: "role", label: "Função", type: "select", options: [["vendedor", "Vendedor"], ["admin", "Administrador"]], value: "vendedor", required: true },
        ]} />
        <p className="muted publish-hint" style={{ marginTop: "0.8rem" }}>O painel gera uma senha provisória. Peça para a pessoa trocar em “Minha senha” no primeiro acesso.</p>
      </ActionForm>
    </>
  );
}

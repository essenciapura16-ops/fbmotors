import { desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireManager } from "@/lib/auth";
import { getSettings } from "@/lib/manage";
import { saveSettingsAction } from "../../gestao";
import ActionForm from "../../ui/ActionForm";
import { Fields, PageHead, Table } from "../../ui/parts";

export default async function ConfiguracoesPage() {
  const session = await requireManager();
  const db = await getDb();
  const [s, log] = await Promise.all([
    getSettings(),
    db.select({ log: schema.auditLog, user: schema.adminUsers.name }).from(schema.auditLog).leftJoin(schema.adminUsers, eq(schema.auditLog.userId, schema.adminUsers.id)).orderBy(desc(schema.auditLog.id)).limit(50),
  ]);
  return (
    <>
      <PageHead title="Configurações" />
      <ActionForm action={saveSettingsAction} csrf={session.csrfToken} submit="Salvar configurações">
        <Fields fields={[
          { name: "companyName", label: "Razão social", value: s.companyName, hint: "Sai nos contratos e recibos." },
          { name: "cnpj", label: "CNPJ", value: s.cnpj, max: 20 },
          { name: "phone", label: "Telefone", value: s.phone, max: 30 },
          { name: "stockDays", label: "Avisar depois de quantos dias no pátio", type: "number", value: s.stockDays, required: true },
          { name: "address", label: "Endereço", value: s.address, full: true, max: 200 },
          { name: "methods", label: "Formas de pagamento (uma por linha)", type: "textarea", value: s.methods, max: 500 },
        ]} />
      </ActionForm>
      <h2>Últimas ações no painel</h2>
      <Table
        empty="Nada registrado."
        head={["Quando", "Quem", "Ação", "Registro"]}
        rows={log.map((r) => ({ key: r.log.id, cells: [r.log.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }), r.user ?? "—", r.log.action.replace(/_/g, " "), r.log.target || "—"] }))}
      />
    </>
  );
}

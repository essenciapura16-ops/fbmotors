import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { todayISO } from "@/lib/format";
import { contactOptions, getSettings, userOptions, vehicleOptions } from "@/lib/manage";
import { adminGetVehicle } from "@/lib/vehicles";
import { createSaleAction } from "../../../gestao";
import ActionForm from "../../../ui/ActionForm";
import { Fields, moneyValue, PageHead, type Field } from "../../../ui/parts";

export default async function NovaVendaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const sp = await searchParams;
  const [vehicles, clients, users, settings, v] = await Promise.all([
    vehicleOptions(true), contactOptions("cliente"), userOptions(), getSettings(), adminGetVehicle(Number(sp.veiculo)),
  ]);
  const seller: Field[] = manager ? [{ name: "sellerId", label: "Vendedor", type: "select", options: users, empty: "Não informado", value: session.user.id }] : [];
  const commission: Field[] = manager ? [{ name: "commissionCents", label: "Comissão do vendedor (R$)", type: "money" }] : [];
  return (
    <>
      <PageHead title="Registrar venda" sub="O carro sai do site e as parcelas entram no financeiro automaticamente.">
        <Link href="/painel/ficha/contato/novo?kind=cliente" className="btn btn-ghost btn-sm">+ Cadastrar cliente antes</Link>
      </PageHead>
      <ActionForm action={createSaleAction} csrf={session.csrfToken} submit="Concluir venda" confirm="Confirmar a venda? O veículo sai do estoque do site.">
        <Fields
          fields={[
            { name: "vehicleId", label: "Veículo", type: "select", options: vehicles, empty: "Escolha", required: true, value: v && v.status !== "vendido" ? v.id : "" },
            { name: "clientId", label: "Cliente", type: "select", options: clients, empty: "Escolha", required: true },
            ...seller,
            { name: "soldOn", label: "Data da venda", type: "date", required: true, value: todayISO() },
            { name: "priceCents", label: "Valor da venda (R$)", type: "money", required: true, value: moneyValue(v?.priceCents) },
            { name: "downCents", label: "Entrada já recebida (R$)", type: "money" },
            { name: "downMethod", label: "Forma da entrada", list: settings.methodList, max: 40 },
            { name: "tradeCents", label: "Valor da troca (R$)", type: "money" },
            { name: "tradeVehicle", label: "Veículo recebido na troca", max: 160, placeholder: "Ex.: Gol 2015, placa…" },
            { name: "method", label: "Forma de pagamento do saldo", list: settings.methodList, max: 40 },
            { name: "installments", label: "Parcelas do saldo", type: "number", value: 1, hint: "Financiamento do banco: use 1, o banco paga de uma vez." },
            { name: "firstDue", label: "Vencimento do saldo / 1ª parcela", type: "date" },
            ...commission,
            { name: "notes", label: "Observações", type: "textarea" },
          ]}
        />
      </ActionForm>
    </>
  );
}

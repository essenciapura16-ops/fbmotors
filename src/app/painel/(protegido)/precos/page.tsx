import { requireAdmin } from "@/lib/auth";
import { formatKm, formatMoney, formatPrice, yearLabel } from "@/lib/format";
import { daysInStock, expenseMap, internalMap } from "@/lib/manage";
import { adminListVehicles } from "@/lib/vehicles";
import { updatePricesAction } from "../../gestao";
import ActionForm from "../../ui/ActionForm";
import { moneyValue, PageHead, Table, Tabs } from "../../ui/parts";
import PrintButton from "../../ui/PrintButton";

/** As "tabelas" da loja: preços para o vendedor, custos para o gestor e atualização em lote. */
export default async function PrecosPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const aba = manager ? ((await searchParams).aba ?? "precos") : "precos";
  const [all, internal, expenses] = await Promise.all([adminListVehicles(), internalMap(), manager ? expenseMap() : new Map<number, number>()]);
  const list = all.filter((v) => v.status !== "vendido").sort((a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`, "pt-BR"));
  const name = (v: (typeof list)[number]) => <><strong>{v.brand} {v.model}</strong><div className="muted">{v.version}</div></>;

  return (
    <>
      <PageHead title="Tabela de preços" sub={`${list.length} veículos em estoque`}>
        <PrintButton />
      </PageHead>
      {manager && <Tabs base="/painel/precos" current={aba} items={[["precos", "Preços"], ["custos", "Custos e margem"], ["atualizar", "Atualizar valores"]]} />}
      {aba === "custos" ? (
        <>
          <p className="muted">Gastos são as contas a pagar ligadas ao veículo, sem contar “Compra de veículo”.</p>
          <Table
            empty="Estoque vazio."
            head={["Veículo", "Dias", "Custo", "Gastos", "Custo total", "FIPE", "Preço", "Margem"]}
            rows={list.map((v) => {
              const i = internal.get(v.id);
              const spent = expenses.get(v.id) ?? 0;
              const total = i?.costCents == null ? null : i.costCents + spent;
              const margin = total === null || v.priceCents === null ? null : v.priceCents - total;
              return { key: v.id, tone: margin !== null && margin < 0 ? "bad" : undefined, cells: [name(v), daysInStock(v, i ?? null), formatMoney(i?.costCents), formatMoney(spent), formatMoney(total), formatMoney(i?.fipeCents), formatPrice(v.priceCents), formatMoney(margin)] };
            })}
          />
        </>
      ) : aba === "atualizar" ? (
        <ActionForm action={updatePricesAction} csrf={session.csrfToken} submit="Salvar preços alterados" confirm="Os novos preços aparecem no site na hora. Continuar?">
          <p className="muted">Altere só o que precisar. Deixe vazio para mostrar “Consulte”.</p>
          <Table
            empty="Estoque vazio."
            head={["Veículo", "Ano", "FIPE", "Preço mínimo", "Preço no site (R$)"]}
            rows={list.map((v) => ({
              key: v.id,
              cells: [
                name(v), yearLabel(v), formatMoney(internal.get(v.id)?.fipeCents), formatMoney(internal.get(v.id)?.minPriceCents),
                <div key="p">
                  <input type="hidden" name={`old_${v.id}`} value={v.priceCents ?? ""} />
                  <input className="input price-input" name={`price_${v.id}`} inputMode="decimal" maxLength={16} defaultValue={moneyValue(v.priceCents)} aria-label={`Preço de ${v.brand} ${v.model}`} />
                </div>,
              ],
            }))}
          />
        </ActionForm>
      ) : (
        <Table
          empty="Estoque vazio."
          head={["Veículo", "Ano", "Km", "Cor", "Câmbio", "Opcionais", "Preço"]}
          rows={list.map((v) => ({ key: v.id, cells: [name(v), yearLabel(v), formatKm(v.km), v.color || "—", v.transmission || "—", v.features.slice(0, 6).join(", ") || "—", <strong key="p">{formatPrice(v.priceCents)}</strong>] }))}
        />
      )}
    </>
  );
}

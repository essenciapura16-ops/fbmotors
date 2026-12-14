import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { SocialChannel } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { defaultCaption } from "@/lib/caption";
import { env } from "@/lib/env";
import { formatDate, formatMoney, formatPrice } from "@/lib/format";
import { CHECKLIST, contactOptions, daysInStock, expenseMap, getSettings, internalMap, listSales, pendencies, PLATING, pricedSuppliers } from "@/lib/manage";
import { channelConfigured } from "@/lib/meta";
import { socialHistory } from "@/lib/social";
import { thumbOf } from "@/lib/thumb";
import { adminGetVehicle } from "@/lib/vehicles";
import { coverPhotoAction, deletePhotoAction, deleteVehicleAction } from "../../../actions";
import { saveChecklistAction, saveInternalAction } from "../../../gestao";
import ActionForm from "../../../ui/ActionForm";
import { Fields, moneyValue, PageHead, Table, Tabs, Tile, type Field } from "../../../ui/parts";
import PhotoUploader from "../PhotoUploader";
import PublishPanel, { type ChannelInfo } from "../PublishPanel";
import VehicleForm from "../VehicleForm";

// o Instagram leva alguns segundos para processar cada foto
export const maxDuration = 120;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function EditVehiclePage({ params, searchParams }: Props) {
  const session = await requireAdmin();
  const manager = session.user.role === "admin";
  const csrf = session.csrfToken;
  const { id } = await params;
  const sp = await searchParams;
  const v = await adminGetVehicle(Number(id));
  if (!v) notFound();
  const base = `/painel/veiculos/${v.id}`;
  const tabs: [string, string][] = [["dados", "Dados e fotos"], ["interno", "Interno e documentação"], ["checklist", "Checklist"], ...(manager ? [["custos", "Custos"] as [string, string]] : []), ["publicar", "Publicar"]];
  const aba = tabs.some(([k]) => k === sp.aba) ? sp.aba! : "dados";
  const [internals, settings] = await Promise.all([internalMap([v.id]), getSettings()]);
  const i = internals.get(v.id) ?? null;
  const pending = v.status === "vendido" ? [] : pendencies(v, i, manager, settings.stockLimit);

  let body: React.ReactNode;
  if (aba === "interno") {
    const money: Field[] = manager
      ? [
          { name: "costCents", label: "Custo de compra (R$)", type: "money", value: moneyValue(i?.costCents), hint: "No consignado, quanto o dono vai receber." },
          { name: "minPriceCents", label: "Preço mínimo (R$)", type: "money", value: moneyValue(i?.minPriceCents) },
          { name: "fipeCents", label: "Tabela FIPE (R$)", type: "money", value: moneyValue(i?.fipeCents) },
          { name: "supplierId", label: "Comprado de / dono", type: "select", options: await contactOptions(), empty: "Não informado", value: i?.supplierId },
        ]
      : [];
    body = (
      <ActionForm action={saveInternalAction} csrf={csrf} hidden={{ id: v.id }} submit="Salvar dados internos">
        <p className="muted">Estas informações são só da equipe e nunca aparecem no site.</p>
        <Fields
          fields={[
            { name: "plate", label: "Placa", value: i?.plate, max: 8, placeholder: "ABC1D23" },
            { name: "renavam", label: "Renavam", value: i?.renavam, max: 14 },
            { name: "chassis", label: "Chassi", value: i?.chassis, max: 20 },
            { name: "origin", label: "Origem", type: "select", options: [["loja", "Da loja"], ["consignado", "Consignado"]], value: i?.origin ?? "loja", required: true },
            { name: "entryDate", label: "Entrada no pátio", type: "date", value: i?.entryDate, hint: "Vazio = conta desde o cadastro no painel." },
            ...money,
            { name: "plating", label: "Emplacamento e documentação", type: "select", options: PLATING, value: i?.plating ?? "nao_informado", required: true },
            { name: "platingNotes", label: "Andamento da documentação", type: "textarea", max: 1000, value: i?.platingNotes },
            { name: "notes", label: "Observações internas", type: "textarea", value: i?.notes },
          ]}
        />
      </ActionForm>
    );
  } else if (aba === "checklist") {
    body = (
      <ActionForm action={saveChecklistAction} csrf={csrf} hidden={{ id: v.id }} submit="Salvar checklist">
        {CHECKLIST.map(([key, label]) => (
          <div key={key} className="check-row" role="radiogroup" aria-label={label}>
            {label}
            <span>
              {[["ok", "OK"], ["problema", "Problema"], ["", "Não visto"]].map(([val, text]) => (
                <label key={val}>
                  <input type="radio" name={`c_${key}`} value={val} defaultChecked={(i?.checklist[key] ?? "") === val} /> {text}
                </label>
              ))}
            </span>
          </div>
        ))}
        <div className="field" style={{ marginTop: "1rem" }}>
          <label htmlFor="checklistNotes">Observações da vistoria</label>
          <textarea id="checklistNotes" name="checklistNotes" className="input" rows={4} maxLength={2000} defaultValue={i?.checklistNotes} />
        </div>
      </ActionForm>
    );
  } else if (aba === "custos") {
    const db = await getDb();
    const f = schema.financeEntries;
    const [entries, spentMap, sales, suppliers] = await Promise.all([
      db.select().from(f).where(and(eq(f.vehicleId, v.id), eq(f.kind, "pagar"))).orderBy(desc(f.dueDate)),
      expenseMap(),
      listSales(),
      pricedSuppliers(),
    ]);
    const spent = spentMap.get(v.id) ?? 0;
    const price = sales.find((s) => s.sale.vehicleId === v.id)?.sale.priceCents ?? v.priceCents;
    const total = i?.costCents == null ? null : i.costCents + spent;
    body = (
      <>
        <div className="tiles">
          <Tile label="Custo de compra" value={formatMoney(i?.costCents)} href={`${base}?aba=interno`} note={i?.costCents == null ? "Informar" : undefined} />
          <Tile label="Gastos" value={formatMoney(spent)} />
          <Tile label="Custo total" value={formatMoney(total)} />
          <Tile label={v.status === "vendido" ? "Valor da venda" : "Preço anunciado"} value={formatPrice(price)} />
          <Tile label="Margem" value={formatMoney(total === null || price === null ? null : price - total)} />
        </div>
        <div className="page-actions" style={{ marginBottom: "1rem" }}>
          <Link className="btn btn-primary btn-sm" href={`/painel/ficha/lancamento/novo?kind=pagar&vehicleId=${v.id}&category=${encodeURIComponent("Oficina e revisão")}`}>+ Lançar gasto</Link>
          {suppliers.map((s) => (
            <Link key={s.id} className="btn btn-ghost btn-sm" href={`/painel/ficha/lancamento/novo?kind=pagar&vehicleId=${v.id}&contactId=${s.id}`}>+ {s.service || s.name} · {formatMoney(s.serviceCents)}{s.service ? ` (${s.name})` : ""}</Link>
          ))}
        </div>
        <Table
          empty="Nenhum gasto lançado para este veículo."
          head={["Vencimento", "Descrição", "Categoria", "Valor", "Situação"]}
          rows={entries.map((e) => ({ key: e.id, cells: [formatDate(e.dueDate), <Link key="l" href={`/painel/ficha/lancamento/${e.id}`}>{e.description}</Link>, e.category || "—", formatMoney(e.amountCents), e.paidDate ? `Pago em ${formatDate(e.paidDate)}` : "Em aberto"] }))}
        />
      </>
    );
  } else if (aba === "publicar") {
    const history = await socialHistory(v.id);
    const channel = (name: SocialChannel): ChannelInfo => {
      const own = history.filter((p) => p.channel === name);
      // uma falha posterior não esconde que já existe um post no ar
      const last = own.find((p) => p.status !== "falhou" && p.status !== "simulado") ?? own[0];
      return {
        connected: channelConfigured(name),
        last: last
          ? { status: last.status, when: last.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }), permalink: last.permalink }
          : null,
      };
    };
    const channels = { instagram: channel("instagram"), facebook: channel("facebook") };
    const caption = defaultCaption(v);
    body = (
      <PublishPanel
        key={caption}
        vehicleId={v.id}
        csrf={csrf}
        initialCaption={caption}
        photos={v.photos.map((p) => thumbOf(p.url))}
        onSite={v.published && v.status !== "vendido"}
        sold={v.status === "vendido"}
        simulate={!env.isProd && !channels.instagram.connected && !channels.facebook.connected}
        channels={channels}
      />
    );
  } else {
    body = (
      <>
        <section style={{ marginBottom: "2rem" }}>
          <h2>Fotos ({v.photos.length})</h2>
          <PhotoUploader vehicleId={v.id} csrf={csrf} />
          {v.photos.length > 0 && (
            <div className="photo-grid">
              {v.photos.map((p, n) => (
                <div key={p.id} className="photo-item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Foto ${n + 1}`} loading="lazy" />
                  <div className="row">
                    {n === 0 ? (
                      <span className="chip">Capa</span>
                    ) : (
                      <form action={coverPhotoAction}>
                        <input type="hidden" name="csrf" value={csrf} />
                        <input type="hidden" name="photoId" value={p.id} />
                        <button className="btn btn-ghost btn-sm" type="submit">Tornar capa</button>
                      </form>
                    )}
                    <form action={deletePhotoAction}>
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="photoId" value={p.id} />
                      <button className="btn btn-danger btn-sm" type="submit" aria-label={`Excluir foto ${n + 1}`}>Excluir</button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <h2>Dados do veículo</h2>
        <VehicleForm csrf={csrf} v={v} />
        {manager && (
          <form action={deleteVehicleAction} style={{ marginTop: "2rem" }}>
            <input type="hidden" name="csrf" value={csrf} />
            <input type="hidden" name="id" value={v.id} />
            <p className="muted" style={{ fontSize: "0.85rem" }}>
              Para tirar do site sem apagar, marque a situação como “Vendido” ou desmarque “Publicar”. A exclusão é definitiva e apaga também as fotos.
            </p>
            <button className="btn btn-danger btn-sm" type="submit">Excluir veículo definitivamente</button>
          </form>
        )}
      </>
    );
  }

  return (
    <>
      <PageHead
        title={`${v.brand} ${v.model} ${v.yearModel}`}
        sub={
          <>
            {i?.plate && `${i.plate} · `}
            {v.status !== "vendido" && `${daysInStock(v, i)} dias no pátio · `}
            {v.published && v.status !== "vendido" ? <Link href={`/veiculo/${v.slug}`} target="_blank">Ver no site ↗</Link> : "Não visível no site"}
          </>
        }
      >
        {v.status !== "vendido" && <Link href={`/painel/vendas/nova?veiculo=${v.id}`} className="btn btn-primary btn-sm">Vender</Link>}
      </PageHead>
      {sp.salvo && <div className="alert alert-ok">Dados salvos. <Link href={`${base}?aba=publicar`}>Publicar agora</Link></div>}
      {sp.erro === "venda" && <div className="alert alert-error" role="alert">Este veículo tem uma venda registrada e não pode ser excluído: o histórico ficaria sem ele.</div>}
      {pending.length > 0 && <p>{pending.map((p) => <span key={p} className="tag">{p}</span>)}</p>}
      <Tabs base={base} current={aba} items={tabs} />
      {body}
    </>
  );
}

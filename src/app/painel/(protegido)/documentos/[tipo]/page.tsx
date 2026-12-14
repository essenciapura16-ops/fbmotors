import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Contact } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { maskCpf, maskPhone } from "@/lib/br";
import { formatDate, formatKm, formatMoney, todayISO, vehicleTitle, yearLabel } from "@/lib/format";
import { getSettings, internalMap, listSales } from "@/lib/manage";
import { adminGetVehicle } from "@/lib/vehicles";
import { PageHead } from "../../../ui/parts";
import PrintButton from "../../../ui/PrintButton";

const TITLES: Record<string, string> = {
  contrato: "Contrato de compra e venda de veículo",
  recibo: "Recibo",
  garantia: "Termo de garantia",
  "test-drive": "Termo de responsabilidade para test-drive",
  consignacao: "Contrato de consignação de veículo",
};
const BLANK = "____________________";

export default async function DocumentoPage({ params, searchParams }: { params: Promise<{ tipo: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireAdmin();
  const { tipo } = await params;
  const sp = await searchParams;
  if (!Object.hasOwn(TITLES, tipo)) notFound();
  const fromSale = ["contrato", "recibo", "garantia"].includes(tipo);

  let sale = null;
  if (fromSale) {
    const all = await listSales({ sellerId: session.user.role === "admin" ? undefined : session.user.id });
    sale = all.find((r) => r.sale.id === Number(sp.venda))?.sale ?? null;
    if (!sale) notFound();
  }
  const db = await getDb();
  const contactId = sale?.clientId ?? Number(sp.cliente);
  const vehicle = await adminGetVehicle(sale?.vehicleId ?? Number(sp.veiculo));
  const [person] = Number.isSafeInteger(contactId) && contactId > 0 ? await db.select().from(schema.contacts).where(eq(schema.contacts.id, contactId)).limit(1) : [];
  if (!vehicle || !person) notFound();
  const [settings, internals] = await Promise.all([getSettings(), internalMap([vehicle.id])]);
  const i = internals.get(vehicle.id);
  const today = formatDate(todayISO());

  const store = <><strong>{settings.companyName}</strong>, CNPJ {settings.cnpj || BLANK}, com endereço em {settings.address}</>;
  const who = (p: Contact) => <><strong>{p.name}</strong>, CPF/CNPJ {(p.document.length === 11 ? maskCpf(p.document) : p.document.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5")) || BLANK}, RG {p.rg || BLANK}, residente em {[p.address, p.city].filter(Boolean).join(", ") || BLANK}, telefone {maskPhone(p.phone) || BLANK}</>;
  const car = (
    <p>
      <strong>{vehicleTitle(vehicle)}</strong>, ano {yearLabel(vehicle)}, cor {vehicle.color || BLANK}, placa {i?.plate || BLANK}, chassi {i?.chassis || BLANK}, Renavam {i?.renavam || BLANK}, com {formatKm(vehicle.km)}.
    </p>
  );
  const rest = sale ? sale.priceCents - sale.downCents - sale.tradeCents : 0;

  return (
    <>
      <div className="no-print">
        <PageHead title={TITLES[tipo]} sub="Clique no texto para ajustar antes de imprimir. As mudanças valem só para esta impressão.">
          <PrintButton />
        </PageHead>
      </div>
      <article className="doc" contentEditable suppressContentEditableWarning spellCheck={false}>
        <h1>{TITLES[tipo]}</h1>
        {tipo === "contrato" && sale && (
          <>
            <p><strong>Vendedora:</strong> {store}.</p>
            <p><strong>Comprador(a):</strong> {who(person)}.</p>
            <h2>1. Veículo</h2>
            {car}
            <h2>2. Preço e pagamento</h2>
            <p>
              O preço é de <strong>{formatMoney(sale.priceCents)}</strong>, pago assim:
              {sale.downCents > 0 && ` entrada de ${formatMoney(sale.downCents)};`}
              {sale.tradeCents > 0 && ` veículo ${sale.tradeVehicle}, recebido por ${formatMoney(sale.tradeCents)};`}
              {rest > 0 && ` saldo de ${formatMoney(rest)} em ${sale.installments} parcela(s)${sale.method ? `, por ${sale.method}` : ""}.`}
            </p>
            <h2>3. Entrega e transferência</h2>
            <p>O veículo é entregue em {formatDate(sale.soldOn)}, no estado em que foi vistoriado pelo(a) comprador(a). A partir da entrega, multas, tributos e responsabilidade pelo uso são do(a) comprador(a), que deve fazer a transferência no prazo legal.</p>
            <h2>4. Garantia</h2>
            <p>A vendedora responde pela garantia prevista em lei, nos termos do Código de Defesa do Consumidor.</p>
            <h2>5. Foro</h2>
            <p>Fica eleito o foro da comarca do domicílio do(a) comprador(a).</p>
            {sale.notes && <><h2>6. Observações</h2><p style={{ whiteSpace: "pre-wrap" }}>{sale.notes}</p></>}
          </>
        )}
        {tipo === "recibo" && sale && (
          <>
            <p>Recebemos de {who(person)}, a importância de <strong>{formatMoney(sale.downCents > 0 ? sale.downCents : sale.priceCents)}</strong>, referente a {sale.downCents > 0 ? "entrada na compra" : "compra"} do veículo:</p>
            {car}
            <p>Valor total da venda: {formatMoney(sale.priceCents)}.</p>
          </>
        )}
        {tipo === "garantia" && sale && (
          <>
            <p>{store}, concede a {who(person)}, garantia do veículo abaixo, vendido em {formatDate(sale.soldOn)}:</p>
            {car}
            <p>A garantia é a legal, de 90 (noventa) dias para vícios aparentes, contados da entrega, conforme o Código de Defesa do Consumidor. Em caso de problema, o(a) comprador(a) deve procurar a loja pelo telefone {settings.phone} antes de fazer qualquer reparo.</p>
          </>
        )}
        {tipo === "test-drive" && (
          <>
            <p>{who(person)}, portador(a) da CNH nº {BLANK}, válida até ____/____/______, declara que recebe de {store}, para teste, o veículo:</p>
            {car}
            <p>Saída: ____/____/______ às ____:____. Devolução prevista: ____:____.</p>
            <p>Declara estar habilitado(a) e em condições de dirigir, e assume a responsabilidade por infrações de trânsito e danos que causar durante o teste.</p>
          </>
        )}
        {tipo === "consignacao" && (
          <>
            <p><strong>Proprietário(a):</strong> {who(person)}.</p>
            <p><strong>Loja:</strong> {store}.</p>
            <h2>1. Veículo entregue para venda</h2>
            {car}
            <h2>2. Valores</h2>
            <p>O(a) proprietário(a) receberá {BLANK} pela venda. O que passar desse valor fica com a loja, como remuneração.</p>
            <h2>3. Prazo</h2>
            <p>A consignação vale por {BLANK} dias. Depois disso, o veículo pode ser retirado mediante aviso.</p>
            <h2>4. Responsabilidades</h2>
            <p>O(a) proprietário(a) declara que o veículo está livre de dívidas, multas e restrições, salvo as informadas aqui: {BLANK}. A loja responde pela guarda do veículo enquanto ele estiver no pátio.</p>
          </>
        )}
        <p style={{ marginTop: "2rem" }}>Florianópolis/SC, {today}.</p>
        <div className="signatures">
          <div>{settings.companyName}</div>
          <div>{person.name}</div>
        </div>
      </article>
    </>
  );
}

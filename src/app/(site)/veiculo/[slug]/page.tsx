import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Gallery from "@/components/Gallery";
import JsonLd from "@/components/JsonLd";
import { PinIcon, WhatsIcon } from "@/components/icons";
import { site, whatsappLink } from "@/config/site";
import { yearLabel } from "@/lib/format";
import { formatKm, formatPrice, getPublicVehicle, vehicleTitle } from "@/lib/vehicles";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const v = await getPublicVehicle(slug);
  if (!v) return { title: "Veículo não encontrado" };
  const title = `${vehicleTitle(v)} ${yearLabel(v)}`;
  return {
    title,
    description: `${title}, ${formatKm(v.km)}, ${formatPrice(v.priceCents)}. Disponível na FB Motors em Ingleses – Florianópolis.`,
    alternates: { canonical: `/veiculo/${v.slug}` },
    openGraph: { title, images: v.photos[0] ? [v.photos[0].url] : undefined },
  };
}

export default async function VehiclePage({ params }: { params: Params }) {
  const { slug } = await params;
  const v = await getPublicVehicle(slug);
  if (!v) notFound();

  const title = vehicleTitle(v);
  const sold = v.status === "vendido";
  const msg = `Olá, FB Motors! Tenho interesse no ${title} ${yearLabel(v)} (${formatPrice(v.priceCents)}) que vi no site. Ainda está disponível?`;
  const base = process.env.SITE_URL || "http://localhost:3000";

  const specs: [string, string][] = [
    ["Ano", `${yearLabel(v)}`],
    ["Quilometragem", formatKm(v.km)],
    ["Câmbio", v.transmission || "—"],
    ["Combustível", v.fuel || "—"],
    ["Cor", v.color || "—"],
    ["Tipo", v.type === "moto" ? "Moto" : "Carro"],
  ];

  return (
    <div className="container">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": v.type === "moto" ? "Motorcycle" : "Car",
          name: `${title} ${v.yearModel}`,
          brand: { "@type": "Brand", name: v.brand },
          model: v.model,
          vehicleModelDate: String(v.yearModel),
          mileageFromOdometer: { "@type": "QuantitativeValue", value: v.km, unitCode: "KMT" },
          image: v.photos.map((p) => (p.url.startsWith("http") ? p.url : base + p.url)),
          offers:
            v.priceCents !== null
              ? {
                  "@type": "Offer",
                  price: (v.priceCents / 100).toFixed(2),
                  priceCurrency: "BRL",
                  availability: sold ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
                  seller: { "@type": "AutoDealer", name: site.name },
                }
              : undefined,
        }}
      />

      <nav className="breadcrumb" aria-label="Você está em">
        <Link href="/">Início</Link> / <Link href="/estoque">Estoque</Link> / <span>{title}</span>
      </nav>

      <div className="vehicle-layout">
        <div>
          <Gallery photos={v.photos.map((p) => ({ id: p.id, url: p.url }))} alt={title} />

          {v.description && (
            <section style={{ marginTop: "2.5rem" }}>
              <h2 style={{ fontSize: "1.4rem" }}>Sobre o veículo</h2>
              {/* Texto renderizado como texto puro – o React escapa o conteúdo (sem HTML). */}
              <p className="prose">{v.description}</p>
            </section>
          )}
          {v.features.length > 0 && (
            <section style={{ marginTop: "2rem" }}>
              <h2 style={{ fontSize: "1.4rem" }}>Itens e opcionais</h2>
              <ul className="feature-list">
                {v.features.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="panel sticky">
          {sold ? (
            <span className="badge vendido" style={{ position: "static" }}>
              Vendido
            </span>
          ) : v.status === "reservado" ? (
            <span className="badge reservado" style={{ position: "static" }}>
              Reservado
            </span>
          ) : null}
          <h1 style={{ fontSize: "1.8rem", marginTop: "0.8rem" }}>{title}</h1>
          <div className="price-big">{formatPrice(v.priceCents)}</div>

          <dl className="spec-table">
            {specs.map(([k, val]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>

          <div className="stack">
            {sold ? (
              <a href={whatsappLink(`Olá! Vi que o ${title} foi vendido. Vocês têm algo parecido?`)} className="btn btn-whats" target="_blank" rel="noopener noreferrer">
                <WhatsIcon /> Procurar similar
              </a>
            ) : (
              <>
                <a href={whatsappLink(msg)} className="btn btn-whats" target="_blank" rel="noopener noreferrer">
                  <WhatsIcon /> Tenho interesse
                </a>
                <Link href={`/financiamento?veiculo=${v.slug}`} className="btn btn-dark">
                  Simular financiamento
                </Link>
                <a
                  href={whatsappLink(`Olá! Quero dar meu veículo na troca pelo ${title} ${v.yearModel}.`)}
                  className="btn btn-ghost"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Quero dar meu usado na troca
                </a>
              </>
            )}
          </div>
          <p className="muted" style={{ fontSize: "0.85rem", marginTop: "1.2rem", display: "flex", gap: "0.4rem" }}>
            <PinIcon className="" />
            <span>
              {site.address.street} – {site.address.district}, {site.address.city}/{site.address.state}
            </span>
          </p>
          <p className="muted" style={{ fontSize: "0.78rem", margin: 0 }}>
            Preço e disponibilidade sujeitos a alteração. Confirme as condições com nossa equipe.
          </p>
        </aside>
      </div>
    </div>
  );
}

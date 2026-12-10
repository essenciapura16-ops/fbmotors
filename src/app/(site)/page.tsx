import Link from "next/link";
import BrandStrip from "@/components/BrandStrip";
import JsonLd from "@/components/JsonLd";
import StockShowcase from "@/components/StockShowcase";
import VehicleCard from "@/components/VehicleCard";
import { ArrowIcon, CashIcon, KeyIcon, ShieldIcon, SwapIcon } from "@/components/icons";
import { site, whatsappLink } from "@/config/site";
import ScrollAssembly from "@/components/ScrollAssembly";
import { thumbOf } from "@/lib/thumb";
import { listFeatured, listPublicVehicles, stockStats } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [showcase, stats, porscheSearch] = await Promise.all([
    listFeatured(9),
    stockStats(),
    listPublicVehicles({ q: "Porsche" }),
  ]);
  const porsche = porscheSearch.items[0];
  const withPhotos = showcase.filter((v) => v.photos.length > 0);
  const featured = withPhotos.filter((v) => v.featured);
  const heroBase = (featured.length ? featured : withPhotos).slice(0, 4);
  // o ciclo de troca do hero é calculado para 4 imagens: completa repetindo
  const hero = heroBase.length ? Array.from({ length: 4 }, (_, i) => heroBase[i % heroBase.length]) : [];
  // imagens das seções de destaque: fotos diferentes da capa, de veículos em destaque
  const pick = (vi: number, pi: number) => {
    const v = withPhotos[vi % Math.max(1, withPhotos.length)];
    return v?.photos[Math.min(pi, v.photos.length - 1)]?.url;
  };
  const splitImg = pick(1, 1);
  const collageA = pick(2, 2);
  const collageB = pick(3, 0);
  const base = process.env.SITE_URL || "http://localhost:3000";
  const counts = {
    todos: showcase.length,
    destaque: showcase.filter((v) => v.featured).length,
    carro: showcase.filter((v) => v.type === "carro").length,
    moto: showcase.filter((v) => v.type === "moto").length,
  };

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "AutoDealer",
          name: site.name,
          slogan: site.slogan,
          url: base,
          logo: `${base}/logo-fb-motors-v2.png`,
          telephone: "+" + site.whatsapp.number,
          email: site.email,
          sameAs: [site.instagram.url],
          openingHours: ["Mo-Fr 09:00-19:00", "Sa 09:00-16:00"],
          address: {
            "@type": "PostalAddress",
            streetAddress: site.address.street,
            addressLocality: site.address.city,
            addressRegion: site.address.state,
            addressCountry: site.address.country,
          },
        }}
      />

      {/* ------------------------------------------------ 1. HERO */}
      <section className="hero-v3" data-hero>
        <div className="container hero-v3-grid">
          <div className="hero-v3-text">
            <h1 className="hero-v3-title rise">
              A chave
              <br />
              da sua
              <br />
              <span>conquista</span>
            </h1>
            <p className="hero-v3-lead rise" style={{ animationDelay: "0.15s" }}>
              Seminovos e 0 km, nacionais e importados, em {site.address.district} – {site.address.city}.
            </p>
            <div className="hero-v3-actions rise" style={{ animationDelay: "0.3s" }}>
              <Link href="/estoque" className="btn btn-outline-strong">
                Ver estoque
              </Link>
              <a
                href={whatsappLink("Olá, FB Motors! Vim pelo site e gostaria de atendimento.")}
                className="link-arrow"
                target="_blank"
                rel="noopener noreferrer"
              >
                Falar com um consultor <ArrowIcon />
              </a>
            </div>
          </div>
          <div className="hero-v3-media" aria-hidden>
            {hero.map((v, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={i}
                src={v.photos[0].url}
                alt=""
                className="hero-slide"
                style={{ animationDelay: `${i * 6}s` }}
                fetchPriority={i === 0 ? "high" : "low"}
              />
            ))}
          </div>
        </div>
      </section>

      <BrandStrip brands={stats.brands} />

      <ScrollAssembly
        ctaHref={porsche ? `/veiculo/${porsche.slug}` : "/estoque"}
        ctaLabel={porsche ? `Ver o ${porsche.brand} ${porsche.model} do estoque` : "Ver estoque"}
      />

      {/* ------------------------------------------------ 2. DESTAQUES */}
      <section className="section specials" id="destaques">
        <div className="container">
          <h2 className="title-v3" data-reveal>
            Destaques do estoque
          </h2>
          {showcase.length > 0 ? (
            <StockShowcase counts={counts} variant="line">
              {showcase.map((v) => (
                <div key={v.id} className="reveal-item" data-type={v.type} data-featured={v.featured || undefined}>
                  <VehicleCard v={v} compact />
                </div>
              ))}
            </StockShowcase>
          ) : (
            <div className="empty">Nosso estoque está sendo atualizado. Fale com a gente pelo WhatsApp.</div>
          )}
          <div className="center" style={{ marginTop: "2.5rem" }}>
            <Link href="/estoque" className="btn btn-outline-strong">
              Ver todos os {stats.total} veículos
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ 3. DESTAQUE DIVIDIDO */}
      <section className="split-v3">
        <div className="split-v3-media" data-reveal>
          {splitImg && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={splitImg} alt="" loading="lazy" />
          )}
        </div>
        <div className="split-v3-text" data-reveal>
          <h2 className="title-v3">
            FB Motors
            <br />
            Ingleses
          </h2>
          <a href={site.instagram.url} className="follow-line" target="_blank" rel="noopener noreferrer">
            <span className="line" aria-hidden /> Siga {site.instagram.handle} <span className="line" aria-hidden />
          </a>
          <p className="muted">Estoque novo aparece primeiro no nosso Instagram.</p>
        </div>
      </section>

      {/* ------------------------------------------------ 4. SOBRE + COLAGEM */}
      <section className="section about-v3">
        <div className="container about-v3-grid">
          <div data-reveal>
            <h2 className="title-v3">Seminovos e 0 km em Florianópolis</h2>
            <p className="muted" style={{ maxWidth: "52ch" }}>
              Selecionamos cada veículo com critério técnico de avaliação, garantindo qualidade e procedência. São{" "}
              {stats.total} veículos de {stats.brands.length} marcas, com atendimento direto e transparente.
            </p>
            <ul className="icon-row">
              <li>
                <SwapIcon /> Troca
              </li>
              <li>
                <ShieldIcon /> Financiamento
              </li>
              <li>
                <CashIcon /> Compramos
              </li>
              <li>
                <KeyIcon /> Procedência
              </li>
            </ul>
            <Link href="/sobre" className="link-arrow">
              Conheça a FB Motors <ArrowIcon />
            </Link>
          </div>
          <div className="collage" data-reveal aria-hidden>
            {collageA && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="collage-a" src={thumbOf(collageA)} alt="" loading="lazy" />
            )}
            {collageB && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="collage-b" src={thumbOf(collageB)} alt="" loading="lazy" />
            )}
          </div>
        </div>
      </section>
    </>
  );
}

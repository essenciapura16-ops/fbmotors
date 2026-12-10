import Link from "next/link";
import { whatsappLink } from "@/config/site";
import { formatKm, formatPrice } from "@/lib/format";
import type { VehicleWithPhotos } from "@/lib/vehicles";
import CardGallery from "./CardGallery";
import { ArrowIcon, CarIcon, WhatsIcon } from "./icons";

export function VehicleMedia({ src, alt }: { src?: string; alt: string }) {
  return src ? (
    // As fotos já são WebP otimizadas no upload; <img> simples evita um otimizador extra.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" decoding="async" />
  ) : (
    <div className="placeholder-media" aria-label="Foto em breve" role="img">
      <CarIcon />
      <span>Fotos em breve</span>
    </div>
  );
}

export default function VehicleCard({ v, compact = false }: { v: VehicleWithPhotos; compact?: boolean }) {
  const title = `${v.brand} ${v.model}`;
  const href = `/veiculo/${v.slug}`;
  const badge =
    v.status === "reservado" ? { cls: "reservado", text: "Reservado" } : v.featured ? { cls: "", text: "Destaque" } : null;

  if (compact) {
    return (
      <article className="card card-special">
        <div className="card-media">
          <CardGallery photos={v.photos.map((p) => p.url)} alt={`${title} ${v.yearModel}`} href={href} />
          {badge && <span className={`badge ${badge.cls}`}>{badge.text}</span>}
        </div>
        <Link href={href} className="special-body">
          <span className="special-row">
            <span className="special-name">
              {v.brand} {v.model}
            </span>
            <span className="special-price">{formatPrice(v.priceCents)}</span>
          </span>
          <span className="special-meta">
            {v.yearModel} · {formatKm(v.km)}
            {v.transmission ? ` · ${v.transmission}` : ""}
          </span>
        </Link>
      </article>
    );
  }

  return (
    <article className="card" data-type={v.type} data-featured={v.featured || undefined}>
      <div className="card-media">
        <CardGallery photos={v.photos.map((p) => p.url)} alt={`${title} ${v.yearModel}`} href={href} />
        {badge && <span className={`badge ${badge.cls}`}>{badge.text}</span>}
        <span className="brand-tag">{v.brand}</span>
      </div>
      <div className="card-body">
        <Link href={href} className="card-title">
          {v.model}
        </Link>
        <span className="card-sub">{v.version || v.brand}</span>
        <div className="specs">
          <span className="chip">{v.yearModel}</span>
          <span className="chip">{formatKm(v.km)}</span>
          {v.transmission && <span className="chip">{v.transmission}</span>}
          {v.fuel && <span className="chip">{v.fuel}</span>}
        </div>
        <span className="card-price">{formatPrice(v.priceCents)}</span>
        <div className="card-actions">
          <Link href={href} className="btn btn-dark btn-sm grow">
            Ver detalhes <ArrowIcon />
          </Link>
          <a
            className="icon-btn whats"
            href={whatsappLink(`Olá, FB Motors! Tenho interesse no ${title} ${v.yearModel} que vi no site.`)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Perguntar sobre ${title} no WhatsApp`}
          >
            <WhatsIcon />
          </a>
        </div>
      </div>
    </article>
  );
}

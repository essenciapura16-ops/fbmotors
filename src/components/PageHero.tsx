import type { ReactNode } from "react";
import type { VehicleType } from "@/db/schema";
import HeroCarShow from "@/components/HeroCarShow";
import { heroPool } from "@/lib/vehicles";

/** Faixa de abertura das páginas internas, com a esteira de carros do estoque à direita. */
export default async function PageHero({
  eyebrow,
  title,
  outline,
  carType,
  children,
}: {
  eyebrow: string;
  title: string;
  outline?: string;
  carType?: VehicleType;
  children?: ReactNode;
}) {
  const pool = await heroPool(carType).catch(() => []);
  return (
    <section className={`page-hero${pool.length ? " has-car" : ""}`}>
      <div className="container page-hero-grid">
        <div className="page-hero-text">
          <span className="eyebrow light rise">{eyebrow}</span>
          <h1 className="display rise" style={{ animationDelay: "0.1s" }}>
            {title} {outline && <span className="outline">{outline}</span>}
          </h1>
          {children && (
            <div className="page-hero-sub rise" style={{ animationDelay: "0.2s" }}>
              {children}
            </div>
          )}
        </div>
      </div>
      <HeroCarShow pool={pool} />
    </section>
  );
}

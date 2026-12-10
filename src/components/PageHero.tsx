import type { ReactNode } from "react";

/** Faixa de abertura das páginas internas, no mesmo estilo da página inicial. */
export default function PageHero({
  eyebrow,
  title,
  outline,
  children,
}: {
  eyebrow: string;
  title: string;
  outline?: string;
  children?: ReactNode;
}) {
  return (
    <section className="page-hero">
      <div className="container">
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
    </section>
  );
}

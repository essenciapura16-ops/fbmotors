"use client";

import { useState, type ReactNode } from "react";

/** Filtros rápidos da vitrine da página inicial (filtra no navegador os cards já renderizados). */
const FILTERS = [
  { key: "todos", label: "Todos" },
  { key: "destaque", label: "Destaques" },
  { key: "carro", label: "Carros" },
  { key: "moto", label: "Motos" },
] as const;

export default function StockShowcase({
  children,
  counts,
  variant = "pills",
}: {
  children: ReactNode;
  counts: Record<string, number>;
  variant?: "pills" | "line";
}) {
  const [f, setF] = useState<(typeof FILTERS)[number]["key"]>("todos");
  return (
    <>
      <div className={variant === "line" ? "pills tabs-line" : "pills"} role="tablist" aria-label="Filtrar vitrine">
        {FILTERS.map((x) => (
          <button
            key={x.key}
            type="button"
            role="tab"
            aria-selected={f === x.key}
            className="pill"
            onClick={() => setF(x.key)}
          >
            {x.label}
            <span className="pill-count">{counts[x.key] ?? 0}</span>
          </button>
        ))}
      </div>
      <div className="grid showcase" data-filter={f}>
        {children}
      </div>
    </>
  );
}

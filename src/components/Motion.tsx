"use client";

import { useEffect } from "react";

/**
 * Efeitos de movimento do site (um único componente, sem bibliotecas externas):
 * - [data-reveal]: elementos surgem ao entrar na tela;
 * - [data-count="N"]: números contam de 0 até N;
 * - cabeçalho muda de estilo após rolar;
 * - --hero-progress: progresso da rolagem sobre o hero (zoom/parallax via CSS).
 * Respeita "reduzir movimento" do sistema operacional.
 */
export default function Motion() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;

    const reveal = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-in");
          reveal.unobserve(e.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    document.querySelectorAll("[data-reveal]").forEach((el) => (reduce ? el.classList.add("is-in") : reveal.observe(el)));

    const counter = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          counter.unobserve(e.target);
          const el = e.target as HTMLElement;
          const end = Number(el.dataset.count) || 0;
          if (reduce) {
            el.textContent = end.toLocaleString("pt-BR");
            continue;
          }
          const start = performance.now();
          const dur = 1400;
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / dur);
            el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))).toLocaleString("pt-BR");
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll("[data-count]").forEach((el) => counter.observe(el));

    const hero = document.querySelector<HTMLElement>("[data-hero]");
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        root.dataset.scrolled = y > 40 ? "true" : "false";
        if (hero && !reduce) {
          const h = hero.offsetHeight || 1;
          root.style.setProperty("--hero-progress", Math.min(1, Math.max(0, y / h)).toFixed(3));
        }
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      reveal.disconnect();
      counter.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return null;
}

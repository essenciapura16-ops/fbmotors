"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HeroCar } from "@/lib/vehicles";

/**
 * Esteira de carros do estoque na faixa de abertura das páginas internas.
 * - Cada abertura de página sorteia um carro diferente dos últimos exibidos
 *   (lembrados só nesta aba do navegador, em sessionStorage – nada é enviado ao servidor).
 * - Troca sozinha a cada INTERVAL ms enquanto a faixa está visível; a próxima foto é
 *   baixada e decodificada ANTES da troca, uma por vez, para não pesar a página.
 * - Com "reduzir movimento" ativo, não troca sozinha.
 */
const KEY = "fbm_hero_recent";
const INTERVAL = 6500;
const SIZES = "(max-width: 760px) 92vw, 52vw";

type Layer = { car: HeroCar; id: number; leaving: boolean };

function readRecent(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string").slice(0, 30) : [];
  } catch {
    return [];
  }
}

function remember(slug: string, keep: number) {
  try {
    const list = [slug, ...readRecent().filter((s) => s !== slug)].slice(0, Math.max(1, keep));
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* navegação privada sem storage: segue sem memória */
  }
}

function pick(pool: HeroCar[], avoid: string[]): HeroCar {
  const fresh = pool.filter((c) => !avoid.includes(c.slug));
  const from = fresh.length ? fresh : pool.filter((c) => c.slug !== avoid[0]);
  const list = from.length ? from : pool;
  return list[Math.floor(Math.random() * list.length)];
}

function preload(car: HeroCar): Promise<void> {
  const img = new Image();
  img.sizes = SIZES;
  img.srcset = `${car.thumb} 640w, ${car.url} 1600w`;
  img.src = car.thumb;
  return img.decode().catch(() => undefined);
}

export default function HeroCarShow({ pool }: { pool: HeroCar[] }) {
  const [layers, setLayers] = useState<Layer[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const busy = useRef(false);
  const current = useRef<string | null>(null);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const keep = 12; // memória compartilhada entre páginas (as motos não apagam o histórico dos carros)

  const show = useCallback(
    async (car: HeroCar) => {
      if (busy.current) return;
      busy.current = true;
      await preload(car);
      const id = ++seq.current;
      current.current = car.slug;
      remember(car.slug, keep);
      setLayers((old) => [...old.filter((l) => !l.leaving).map((l) => ({ ...l, leaving: true })), { car, id, leaving: false }]);
      window.setTimeout(() => setLayers((old) => old.filter((l) => !l.leaving)), 900);
      busy.current = false;
    },
    [keep],
  );

  const next = useCallback(() => {
    if (pool.length === 0) return;
    const recent = readRecent();
    void show(pick(pool, current.current ? [current.current, ...recent] : recent));
  }, [pool, show]);

  // um carro novo a cada página aberta (e a cada troca de filtro no estoque)
  useEffect(() => {
    next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, search]);

  // troca automática só com a faixa visível, a aba ativa e sem "reduzir movimento"
  useEffect(() => {
    if (pool.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (box.current) io.observe(box.current);
    const t = window.setInterval(() => {
      if (visible && document.visibilityState === "visible") next();
    }, INTERVAL);
    return () => {
      window.clearInterval(t);
      io.disconnect();
    };
  }, [pool.length, next]);

  if (pool.length === 0) return null;

  return (
    <div className="hero-car" ref={box}>
      {layers.map(({ car, id, leaving }) => (
        <Link
          key={id}
          href={`/veiculo/${car.slug}`}
          className={`hero-car-slide${leaving ? " leaving" : ""}`}
          aria-hidden={leaving || undefined}
          tabIndex={leaving ? -1 : undefined}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img srcSet={`${car.thumb} 640w, ${car.url} 1600w`} sizes={SIZES} src={car.thumb} alt={car.title} />
          <span className="hero-car-tag">
            <strong>{car.title}</strong>
            <span>{car.price}</span>
          </span>
        </Link>
      ))}
      {pool.length > 1 && (
        <button type="button" className="hero-car-next" onClick={next} aria-label="Mostrar outro carro do estoque">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

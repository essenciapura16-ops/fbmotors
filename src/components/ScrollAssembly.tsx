"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Montagem do Porsche controlada pela rolagem.
 * O vídeo foi convertido em sequência de quadros WebP (public/montagem/{d,m}/NNN.webp):
 * cada posição da rolagem desenha um quadro no <canvas> – funciona igual em todos os
 * navegadores (inclusive iPhone), ao contrário de "arrastar" o tempo de um <video>.
 * Os quadros só começam a baixar quando a seção se aproxima da tela.
 * Com "reduzir movimento" ativo, mostra apenas o carro montado (último quadro).
 */
const FRAMES = 95;
const ASSEMBLY_VIDEO = 0.5; // fração do vídeo em que o carro termina de ser montado
const ASSEMBLY_SCROLL = 0.75; // fração da rolagem dedicada à montagem
const pad = (n: number) => String(n).padStart(3, "0");

const STEPS = [
  { at: 0, title: "Cada peça importa", text: "Por trás de um bom negócio existe um carro avaliado em cada detalhe." },
  { at: 0.4, title: "Avaliação técnica", text: "Motor, suspensão, freios e acabamento: só entra no estoque o que passa no nosso critério." },
  { at: 0.76, title: "Pronto para a sua conquista", text: "Procedência, transparência e a chave na sua mão." },
];

export default function ScrollAssembly({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(reduced);
    const sec = section.current;
    const cv = canvas.current;
    if (!sec || !cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const dir = window.innerWidth < 768 ? "m" : "d";
    const images: (HTMLImageElement | null)[] = new Array(FRAMES).fill(null);
    let current = -1;
    let started = false;
    let raf = 0;

    const draw = (index: number) => {
      // usa o quadro carregado mais próximo (para trás) do desejado
      let i = index;
      while (i >= 0 && !images[i]?.complete) i--;
      if (i < 0) i = images.findIndex((im) => im?.complete);
      const img = i >= 0 ? images[i] : null;
      if (!img || !img.naturalWidth) return;
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      const portrait = cv.height > cv.width;
      ctx.fillStyle = "#05070f";
      ctx.fillRect(0, 0, cv.width, cv.height);
      // paisagem: "cover" (preenche a tela); retrato: carro inteiro, um pouco ampliado, no terço superior
      const s = portrait
        ? (cv.width / img.naturalWidth) * 1.3
        : Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      const y = portrait ? cv.height * 0.36 - dh / 2 : (cv.height - dh) / 2;
      ctx.drawImage(img, (cv.width - dw) / 2, y, dw, dh);
      current = i;
    };

    const load = (i: number) =>
      new Promise<void>((resolve) => {
        if (images[i]) return resolve();
        const img = new Image();
        img.decoding = "async";
        img.fetchPriority = i === 0 ? "auto" : "low";
        img.onload = img.onerror = () => {
          setLoaded((n) => n + 1);
          resolve();
        };
        img.src = `/montagem/${dir}/${pad(i + 1)}.webp`;
        images[i] = img;
      });

    const startLoading = async () => {
      if (started) return;
      started = true;
      await load(reduced ? FRAMES - 1 : 0);
      draw(reduced ? FRAMES - 1 : 0);
      if (reduced) return;
      // carrega em "camadas" (a cada 8, 4, 2, 1) para a rolagem ficar utilizável logo
      for (const step of [8, 4, 2, 1]) {
        const batch: Promise<void>[] = [];
        for (let i = 0; i < FRAMES; i += step) batch.push(load(i));
        await Promise.all(batch);
        update();
      }
    };

    const update = () => {
      const rect = sec.getBoundingClientRect();
      const total = sec.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, total)));
      setProgress(p);
      // a montagem ocupa só a 1ª metade do vídeo: 75% da rolagem para montar, 25% para o carro pronto
      const vp = p < ASSEMBLY_SCROLL ? (p / ASSEMBLY_SCROLL) * ASSEMBLY_VIDEO : ASSEMBLY_VIDEO + ((p - ASSEMBLY_SCROLL) / (1 - ASSEMBLY_SCROLL)) * (1 - ASSEMBLY_VIDEO);
      const target = reduced ? FRAMES - 1 : Math.round(vp * (FRAMES - 1));
      if (target !== current) draw(target);
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        // só depois que a página (fotos dos carros incluídas) terminar de carregar
        if (document.readyState === "complete") startLoading();
        else window.addEventListener("load", () => startLoading(), { once: true });
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(sec);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const step = [...STEPS].reverse().find((s) => progress >= s.at) ?? STEPS[0];
  const done = progress > 0.9 || reduce;

  return (
    <section ref={section} className={`assembly${reduce ? " is-static" : ""}`} aria-label="Montagem do Porsche 911">
      <div className="assembly-sticky">
        <canvas ref={canvas} className="assembly-canvas" role="img" aria-label="Porsche 911 azul sendo montado peça por peça" />
        <div className="assembly-shade" aria-hidden />
        <div className="container assembly-text">
          <span className="eyebrow light">FB Motors</span>
          <h2 key={step.title} className="assembly-title">
            {step.title}
          </h2>
          <p key={step.text} className="assembly-lead">
            {step.text}
          </p>
          <div className={`assembly-cta${done ? " show" : ""}`}>
            <Link href={ctaHref} className="btn btn-white" tabIndex={done ? 0 : -1}>
              {ctaLabel}
            </Link>
          </div>
        </div>
        <div className="assembly-progress" aria-hidden>
          <span style={{ transform: `scaleX(${reduce ? 1 : progress})` }} />
        </div>
        {loaded < 12 && !reduce && <div className="assembly-loading">Carregando…</div>}
      </div>
    </section>
  );
}

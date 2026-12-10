"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/**
 * Montagem do Porsche controlada pela rolagem.
 * O vídeo foi convertido em sequência de quadros WebP (public/montagem/{d,m}/NNN.webp):
 * cada posição da rolagem desenha um quadro no <canvas> – funciona igual em todos os
 * navegadores (inclusive iPhone), ao contrário de "arrastar" o tempo de um <video>.
 *
 * Para ficar fluido:
 * - a posição desenhada "persegue" a rolagem com suavização (sem trancos da roda do mouse
 *   ou do dedo no celular);
 * - entre dois quadros vizinhos é feita uma mistura (crossfade), então não há saltos;
 * - só são desenhados quadros já decodificados (decode() fora da rolagem);
 * - nada no React é re-renderizado durante a rolagem (barra de progresso via estilo direto;
 *   o texto só muda quando troca de etapa).
 * Com "reduzir movimento" ativo, mostra apenas o carro montado (último quadro).
 */
const FRAMES = 95;
const ASSEMBLY_VIDEO = 0.5; // fração do vídeo em que o carro termina de ser montado
const ASSEMBLY_SCROLL = 0.75; // fração da rolagem dedicada à montagem
const SMOOTH = 0.16; // quanto a imagem anda em direção à rolagem a cada quadro de tela
const pad = (n: number) => String(n).padStart(3, "0");

const STEPS = [
  { at: 0, title: "Cada peça importa", text: "Por trás de um bom negócio existe um carro avaliado em cada detalhe." },
  { at: 0.4, title: "Avaliação técnica", text: "Motor, suspensão, freios e acabamento: só entra no estoque o que passa no nosso critério." },
  { at: 0.76, title: "Pronto para a sua conquista", text: "Procedência, transparência e a chave na sua mão." },
];
const stepOf = (p: number) => {
  let s = 0;
  STEPS.forEach((st, i) => {
    if (p >= st.at) s = i;
  });
  return s;
};

export default function ScrollAssembly({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setReduce(reduced);
    const sec = section.current;
    const cv = canvas.current;
    if (!sec || !cv) return;
    const ctx = cv.getContext("2d", { alpha: false });
    if (!ctx) return;

    const dir = window.innerWidth < 768 ? "m" : "d";
    const images: (HTMLImageElement | null)[] = new Array(FRAMES).fill(null);
    const decoded: boolean[] = new Array(FRAMES).fill(false);
    let started = false;
    let visible = false;
    let raf = 0;
    let target = 0; // posição (em quadros, fracionária) pedida pela rolagem
    let shown = -1; // posição atualmente desenhada
    let lastStep = 0;
    let lastDone = false;
    let dirty = false; // um quadro novo foi decodificado: redesenhar
    let lastW = 0;
    let lastH = 0;

    const nearest = (i: number) => {
      // quadro decodificado mais próximo do desejado (procura para os dois lados)
      for (let d = 0; d < FRAMES; d++) {
        if (i - d >= 0 && decoded[i - d]) return i - d;
        if (i + d < FRAMES && decoded[i + d]) return i + d;
      }
      return -1;
    };

    const fitCanvas = () => {
      const w = cv.clientWidth;
      const h = cv.clientHeight;
      // no celular a barra de endereço muda a altura o tempo todo: ignora variações pequenas
      if (Math.abs(w - lastW) < 1 && Math.abs(h - lastH) < 80) return false;
      lastW = w;
      lastH = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      return true;
    };

    const paint = (img: HTMLImageElement, alpha: number) => {
      const portrait = cv.height > cv.width;
      // paisagem: "cover" (preenche a tela); retrato: carro inteiro, um pouco ampliado, no terço superior
      const s = portrait
        ? (cv.width / img.naturalWidth) * 1.3
        : Math.max(cv.width / img.naturalWidth, cv.height / img.naturalHeight);
      const dw = img.naturalWidth * s;
      const dh = img.naturalHeight * s;
      const y = portrait ? cv.height * 0.36 - dh / 2 : (cv.height - dh) / 2;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (cv.width - dw) / 2, y, dw, dh);
    };

    const draw = (pos: number) => {
      const a = Math.floor(pos);
      const b = Math.min(FRAMES - 1, a + 1);
      const t = pos - a;
      const ia = decoded[a] ? a : nearest(a);
      if (ia < 0) return;
      const ib = decoded[a] && decoded[b] ? b : -1;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#05070f";
      ctx.fillRect(0, 0, cv.width, cv.height);
      paint(images[ia]!, 1);
      if (ib >= 0 && t > 0.02) paint(images[ib]!, t);
      ctx.globalAlpha = 1;
    };

    const readScroll = () => {
      const rect = sec.getBoundingClientRect();
      const total = sec.offsetHeight - window.innerHeight;
      const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, total)));
      // 75% da rolagem para montar (1ª metade do vídeo), 25% para o carro pronto
      const vp =
        p < ASSEMBLY_SCROLL
          ? (p / ASSEMBLY_SCROLL) * ASSEMBLY_VIDEO
          : ASSEMBLY_VIDEO + ((p - ASSEMBLY_SCROLL) / (1 - ASSEMBLY_SCROLL)) * (1 - ASSEMBLY_VIDEO);
      target = reduced ? FRAMES - 1 : vp * (FRAMES - 1);
      if (bar.current) bar.current.style.transform = `scaleX(${reduced ? 1 : p})`;
      const s = stepOf(p);
      if (s !== lastStep) setStepIndex((lastStep = s));
      const d = p > 0.9;
      if (d !== lastDone) setDone((lastDone = d));
    };

    // laço de animação: só roda enquanto a seção está visível
    const tick = () => {
      raf = 0;
      if (!visible) return;
      readScroll();
      const resized = fitCanvas();
      const diff = target - shown;
      const next = shown < 0 || Math.abs(diff) < 0.01 ? target : shown + diff * SMOOTH;
      const moving = Math.abs(next - shown) > 0.001;
      if (resized || moving || dirty) {
        shown = next;
        dirty = false;
        draw(shown);
      }
      // parado e sem nada novo: dorme até a próxima rolagem (não gasta bateria)
      if (moving || Math.abs(target - shown) > 0.001) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf && visible) raf = requestAnimationFrame(tick);
    };

    const load = (i: number) =>
      new Promise<void>((resolve) => {
        if (images[i]) return resolve();
        const img = new Image();
        img.decoding = "async";
        img.fetchPriority = i === 0 ? "auto" : "low";
        img.src = `/montagem/${dir}/${pad(i + 1)}.webp`;
        images[i] = img;
        img
          .decode()
          .then(() => {
            decoded[i] = true;
            dirty = true;
            wake();
          })
          .catch(() => undefined)
          .finally(resolve);
      });

    const startLoading = async () => {
      if (started) return;
      started = true;
      await load(reduced ? FRAMES - 1 : 0);
      fitCanvas();
      readScroll();
      shown = -1;
      wake();
      setReady(true);
      if (reduced) return;
      // carrega em "camadas" (a cada 8, 4, 2, 1): a rolagem fica utilizável logo
      for (const step of [8, 4, 2, 1]) {
        const batch: Promise<void>[] = [];
        for (let i = 0; i < FRAMES; i += step) batch.push(load(i));
        await Promise.all(batch);
      }
    };

    // começa a baixar bem antes de a seção chegar na tela
    const preIo = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        preIo.disconnect();
        if (document.readyState === "complete") startLoading();
        else window.addEventListener("load", () => startLoading(), { once: true });
      },
      { rootMargin: "200% 0px" },
    );
    const viewIo = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    });
    preIo.observe(sec);
    viewIo.observe(sec);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      preIo.disconnect();
      viewIo.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
    };
  }, []);

  const step = STEPS[stepIndex];
  const showCta = done || reduce;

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
          <div className={`assembly-cta${showCta ? " show" : ""}`}>
            <Link href={ctaHref} className="btn btn-white" tabIndex={showCta ? 0 : -1}>
              {ctaLabel}
            </Link>
          </div>
        </div>
        <div className="assembly-progress" aria-hidden>
          <span ref={bar} style={{ transform: `scaleX(${reduce ? 1 : 0})` }} />
        </div>
        {!ready && !reduce && <div className="assembly-loading">Carregando…</div>}
      </div>
    </section>
  );
}

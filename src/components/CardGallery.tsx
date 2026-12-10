"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { thumbOf } from "@/lib/thumb";
import { CarIcon } from "./icons";

/** Mini carrossel de fotos dentro do card (rolagem com snap + setas). */
export default function CardGallery({ photos, alt, href }: { photos: string[]; alt: string; href: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);

  if (photos.length === 0) {
    return (
      <Link href={href} className="placeholder-media" aria-label={`${alt} – fotos em breve`}>
        <CarIcon />
        <span>Fotos em breve</span>
      </Link>
    );
  }

  const go = (dir: number) => {
    const el = track.current;
    if (!el) return;
    const next = (i + dir + photos.length) % photos.length;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <>
      <div
        className="card-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
      >
        {photos.map((src, idx) => (
          <Link href={href} key={src} className="card-slide" tabIndex={idx === 0 ? 0 : -1}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbOf(src)} alt={idx === 0 ? alt : ""} loading={idx === 0 ? "eager" : "lazy"} decoding="async" width={640} height={480} />
          </Link>
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="gal-btn prev" onClick={() => go(-1)} aria-label="Foto anterior">
            ‹
          </button>
          <button type="button" className="gal-btn next" onClick={() => go(1)} aria-label="Próxima foto">
            ›
          </button>
          <span className="gal-count" aria-hidden>
            {i + 1}/{photos.length}
          </span>
        </>
      )}
    </>
  );
}

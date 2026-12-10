"use client";

import { useState } from "react";
import { VehicleMedia } from "./VehicleCard";

export default function Gallery({ photos, alt }: { photos: { id: number; url: string }[]; alt: string }) {
  const [i, setI] = useState(0);
  const current = photos[i];
  return (
    <div>
      <div className="gallery-main">
        <VehicleMedia src={current?.url} alt={`${alt} – foto ${i + 1} de ${photos.length || 1}`} />
      </div>
      {photos.length > 1 && (
        <div className="thumbs">
          {photos.map((p, idx) => (
            <button key={p.id} type="button" aria-pressed={idx === i} aria-label={`Ver foto ${idx + 1}`} onClick={() => setI(idx)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PHOTO_TYPES, uploadPhotos } from "@/lib/photo-upload";

export default function PhotoUploader({ vehicleId, csrf }: { vehicleId: number; csrf: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    const { ok, errors } = await uploadPhotos(files, vehicleId, csrf, setStatus);
    setBusy(false);
    setStatus(`${ok} foto(s) enviada(s).${errors.length ? " Problemas: " + errors.join("; ") : ""}`);
    router.refresh();
  }

  return (
    <div className="stack" style={{ marginBottom: "1rem" }}>
      <label className="btn btn-primary" style={{ alignSelf: "flex-start" }} aria-disabled={busy}>
        {busy ? "Enviando…" : "+ Adicionar fotos"}
        <input type="file" accept={PHOTO_TYPES.join(",")} multiple onChange={onChange} disabled={busy} className="sr-only" />
      </label>
      <span className="muted" style={{ fontSize: "0.85rem" }} aria-live="polite">
        {status || "JPG, PNG ou WebP. As fotos são otimizadas e os metadados (inclusive localização GPS) são removidos."}
      </span>
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 2000;

/** Reduz a foto no navegador antes do envio (fotos de celular costumam passar de 4 MB). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 3.5 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/jpeg", 0.88),
  );
}

export default function PhotoUploader({ vehicleId, csrf }: { vehicleId: number; csrf: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;
    setBusy(true);
    let ok = 0;
    const errors: string[] = [];
    for (const [i, file] of files.entries()) {
      setStatus(`Enviando ${i + 1} de ${files.length}…`);
      if (!ACCEPT.includes(file.type)) {
        errors.push(`${file.name}: formato não suportado`);
        continue;
      }
      try {
        const blob = await shrink(file);
        const body = new FormData();
        body.set("vehicleId", String(vehicleId));
        body.set("file", blob, "foto");
        const res = await fetch("/api/admin/photos", {
          method: "POST",
          body,
          headers: { "x-csrf-token": csrf },
          credentials: "same-origin",
        });
        if (res.ok) ok++;
        else errors.push(`${file.name}: ${((await res.json().catch(() => ({}))) as { error?: string }).error ?? "erro"}`);
      } catch {
        errors.push(`${file.name}: não foi possível processar`);
      }
    }
    setBusy(false);
    setStatus(`${ok} foto(s) enviada(s).${errors.length ? " Problemas: " + errors.join("; ") : ""}`);
    router.refresh();
  }

  return (
    <div className="stack" style={{ marginBottom: "1rem" }}>
      <label className="btn btn-primary" style={{ alignSelf: "flex-start" }} aria-disabled={busy}>
        {busy ? "Enviando…" : "+ Adicionar fotos"}
        <input type="file" accept={ACCEPT.join(",")} multiple onChange={onChange} disabled={busy} className="sr-only" />
      </label>
      <span className="muted" style={{ fontSize: "0.85rem" }} aria-live="polite">
        {status || "JPG, PNG ou WebP. As fotos são otimizadas e os metadados (inclusive localização GPS) são removidos."}
      </span>
    </div>
  );
}

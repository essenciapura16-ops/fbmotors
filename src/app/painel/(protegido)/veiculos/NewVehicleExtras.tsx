"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { MAX_PHOTOS, PHOTO_TYPES, uploadPhotos } from "@/lib/photo-upload";
import { publishAction, saveVehicleAction } from "../../actions";

type Network = "instagram" | "facebook";
export type Networks = { connected: Record<Network, boolean>; simulate: boolean };
const NAMES: Record<Network, string> = { instagram: "Instagram", facebook: "Facebook" };

/** Cadastro novo em um clique: salva, envia as fotos e publica nas redes marcadas. */
export function useNewVehicle(csrf: string) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ id: number; problems: string[] } | null>(null);

  async function submit(data: FormData, photos: File[]) {
    if (busy) return;
    const chosen = (Object.keys(NAMES) as Network[]).filter((n) => data.get(n) === "on");
    if (chosen.length && photos.length === 0) return setError("Escolha ao menos uma foto para publicar nas redes sociais.");
    if (chosen.length && data.get("status") === "vendido") return setError("Veículo vendido não pode ser publicado nas redes sociais.");
    if (chosen.length && !window.confirm(`Cadastrar e postar no ${chosen.map((n) => NAMES[n]).join(" e no ")} com a legenda automática?`)) return;
    setError("");
    setBusy("Salvando o veículo…");
    data.set("stay", "1");
    const saved = await saveVehicleAction(undefined, data).catch(() => ({ error: "A conexão caiu. Confira no Estoque se o veículo foi salvo antes de tentar de novo.", id: undefined }));
    if (!saved?.id) {
      setBusy("");
      return setError(saved?.error ?? "Não foi possível salvar.");
    }
    const id = saved.id;
    const { errors: problems } = await uploadPhotos(photos, id, csrf, setBusy);
    if (problems.length && chosen.length) problems.push("Como faltou foto, nada foi postado nas redes. Confira as fotos e publique pela aba Publicar.");
    else
      for (const n of chosen) {
        setBusy(`Publicando no ${NAMES[n]}… pode levar até um minuto.`);
        const body = new FormData();
        body.set("csrf", csrf);
        body.set("id", String(id));
        body.set("target", n);
        body.set("auto", "1");
        const r = await publishAction(body).catch(() => ({ status: "incerto" as const, message: "A conexão caiu. Confira a rede antes de repetir." }));
        if (r.status === "falhou" || r.status === "incerto") problems.push(`${NAMES[n]}: ${r.message}`);
      }
    if (problems.length) {
      setBusy("");
      return setDone({ id, problems });
    }
    router.push(`/painel/veiculos/${id}?salvo=1${chosen.length ? "&aba=publicar" : ""}`);
  }
  return { busy, error, done, submit };
}

export default function NewVehicleExtras(props: { networks: Networks; photos: File[]; setPhotos: (f: File[]) => void; disabled: boolean; children: React.ReactNode }) {
  const { networks, photos, setPhotos, disabled } = props;
  const urls = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  return (
    <>
      <div className="field full">
        <span className="field-title">Fotos</span>
        <label className="btn btn-ghost" style={{ alignSelf: "flex-start" }} aria-disabled={disabled}>
          + Escolher fotos
          <input
            type="file"
            accept={PHOTO_TYPES.join(",")}
            multiple
            disabled={disabled}
            className="sr-only"
            onChange={(e) => {
              const added = Array.from(e.target.files ?? []);
              e.target.value = "";
              setPhotos([...photos, ...added].slice(0, MAX_PHOTOS));
            }}
          />
        </label>
        <span className="muted publish-hint">{photos.length ? `${photos.length} foto(s). A primeira é a capa.` : `JPG, PNG ou WebP, até ${MAX_PHOTOS}. Dá para adicionar mais depois.`}</span>
        {photos.length > 0 && (
          <div className="photo-grid">
            {photos.map((f, i) => (
              <div key={urls[i]} className="photo-item">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[i]} alt={`Foto ${i + 1}`} />
                <div className="row">
                  {i === 0 ? <span className="chip">Capa</span> : <button type="button" className="btn btn-ghost btn-sm" disabled={disabled} onClick={() => setPhotos([f, ...photos.filter((x) => x !== f)])}>Tornar capa</button>}
                  <button type="button" className="btn btn-ghost btn-sm" disabled={disabled} onClick={() => setPhotos(photos.filter((x) => x !== f))}>Tirar</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="field full field-title">Onde publicar</div>
      {props.children}
      {(Object.keys(NAMES) as Network[]).map((n) => {
        const on = networks.connected[n] || networks.simulate;
        return (
          <label key={n} className="check">
            <input type="checkbox" name={n} disabled={!on} /> Publicar no {NAMES[n]}
            {!networks.connected[n] && <span className="tag">{networks.simulate ? "simulação" : "ainda não conectado"}</span>}
          </label>
        );
      })}
    </>
  );
}

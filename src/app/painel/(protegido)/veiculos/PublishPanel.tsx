"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CAPTION_MAX, captionProblem } from "@/lib/caption";
import { publishAction, type PublishResult } from "../../actions";

type Target = "site" | "instagram" | "facebook";
export type ChannelInfo = { connected: boolean; last: { status: string; when: string; permalink: string | null } | null };

const NAMES: Record<Target, string> = { site: "Site", instagram: "Instagram", facebook: "Facebook" };
const STATUS: Record<string, string> = {
  publicando: "Publicação em andamento",
  publicado: "Publicado",
  falhou: "Não publicado",
  incerto: "Sem confirmação",
  simulado: "Simulação concluída (nada foi postado)",
};

export default function PublishPanel(props: {
  vehicleId: number;
  csrf: string;
  initialCaption: string;
  photos: string[];
  onSite: boolean;
  sold: boolean;
  simulate: boolean;
  channels: Record<"instagram" | "facebook", ChannelInfo>;
}) {
  const { vehicleId, csrf, photos, onSite, sold, simulate, channels } = props;
  const router = useRouter();
  const usable = (t: Target) => !sold && (t === "site" || (photos.length > 0 && (channels[t].connected || simulate)));
  const posted = (t: Target) => t !== "site" && ["publicado", "incerto", "publicando"].includes(channels[t].last?.status ?? "");

  const [caption, setCaption] = useState(props.initialCaption);
  const [chosen, setChosen] = useState<Record<Target, boolean>>({
    site: usable("site") && !onSite,
    instagram: usable("instagram") && !posted("instagram"),
    facebook: usable("facebook") && !posted("facebook"),
  });
  const [busy, setBusy] = useState<Target | null>(null);
  const [results, setResults] = useState<Partial<Record<Target, PublishResult>>>({});

  const targets = (Object.keys(NAMES) as Target[]).filter((t) => chosen[t] && usable(t));
  const social = targets.some((t) => t !== "site");
  const problem = social ? captionProblem(caption) : null;

  async function publish() {
    const again = targets.filter(posted).map((t) => NAMES[t]);
    if (again.length && !window.confirm(`Este veículo já pode estar publicado em: ${again.join(" e ")}. Publicar de novo cria outro post. Continuar?`)) return;
    setResults({});
    // uma rede por vez: se uma falhar, as outras seguem, e só a que falhou continua marcada
    for (const t of targets) {
      setBusy(t);
      const body = new FormData();
      body.set("csrf", csrf);
      body.set("id", String(vehicleId));
      body.set("target", t);
      body.set("caption", caption);
      if (posted(t)) body.set("repost", "1");
      const r: PublishResult = await publishAction(body).catch(() => ({
        status: "incerto",
        message: "A conexão caiu. Confira o resultado antes de tentar de novo.",
      }));
      setResults((old) => ({ ...old, [t]: r }));
      if (r.status !== "falhou") setChosen((old) => ({ ...old, [t]: false }));
    }
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="panel publish-grid">
      <div className="stack">
        {sold && <div className="alert alert-error">Veículo vendido: mude a situação para publicar.</div>}
        {simulate && <div className="alert alert-ok">Modo de teste: o Instagram e o Facebook são simulados e nada é postado.</div>}
        <fieldset className="publish-targets" disabled={busy !== null}>
          <legend>Onde publicar</legend>
          {(Object.keys(NAMES) as Target[]).map((t) => {
            const last = t === "site" ? null : channels[t].last;
            const r = results[t];
            return (
              <div key={t} className="publish-target">
                <label>
                  <input
                    type="checkbox"
                    checked={chosen[t] && usable(t)}
                    disabled={!usable(t)}
                    onChange={(e) => setChosen((old) => ({ ...old, [t]: e.target.checked }))}
                  />
                  <strong>{NAMES[t]}</strong>
                </label>
                <span className={r?.status === "falhou" || r?.status === "incerto" ? "publish-bad" : "muted"} aria-live="polite">
                  {busy === t
                    ? "Publicando… pode levar até um minuto"
                    : r
                      ? `${STATUS[r.status]}${r.message ? `: ${r.message}` : ""}`
                      : t === "site"
                        ? onSite ? "Já está no site" : "Ainda não está no site"
                        : !usable(t) && !sold
                          ? photos.length === 0 ? "Adicione fotos primeiro" : "Ainda não conectado"
                          : last ? `${STATUS[last.status]} em ${last.when}` : "Ainda não publicado"}
                  {(r?.permalink ?? last?.permalink) && (
                    <>
                      {" · "}
                      <a href={(r?.permalink ?? last?.permalink)!} target="_blank" rel="noopener noreferrer">
                        Ver post
                      </a>
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </fieldset>
        <div className="field">
          <label htmlFor="caption">Legenda</label>
          <textarea id="caption" className="input" rows={14} maxLength={CAPTION_MAX} value={caption} disabled={busy !== null} onChange={(e) => setCaption(e.target.value)} />
          <span className="muted publish-hint">
            {caption.length}/{CAPTION_MAX} · No Facebook, o link do veículo no site entra no final.
          </span>
        </div>
        {problem && <div className="alert alert-error" role="alert">{problem}</div>}
        <button type="button" className="btn btn-primary" disabled={busy !== null || targets.length === 0 || problem !== null} onClick={publish}>
          {busy ? `Publicando em ${NAMES[busy]}…` : targets.length ? `Publicar em ${targets.map((t) => NAMES[t]).join(", ")}` : "Escolha onde publicar"}
        </button>
      </div>

      <div>
        <p className="publish-hint muted">
          Prévia · {Math.min(photos.length, 10)} foto(s){photos.length > 10 ? " (as redes recebem as 10 primeiras)" : ""}
        </p>
        <div className="social-preview">
          {photos.length > 0 ? (
            <div className="social-strip" tabIndex={0} role="group" aria-label="Fotos do post">
              {photos.slice(0, 10).map((src, i) => (
                <div key={src} className="social-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="back" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Foto ${i + 1}`} className="front" />
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">Sem fotos</div>
          )}
          <p className="social-caption">{caption}</p>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { publishAction } from "../../actions";
import { quickAction } from "../../gestao";

type Target = "site" | "instagram" | "facebook";
export type PublishRow = { id: number; name: string; plate: string; hasPhoto: boolean; caption: string; site: boolean; instagram: string | null; facebook: string | null };

const NAMES: Record<Target, string> = { site: "Site", instagram: "Instagram", facebook: "Facebook" };
const LABEL: Record<string, [string, string]> = {
  publicado: ["Publicado", "tag tag-ok"],
  incerto: ["Conferir na rede", "tag tag-bad"],
  publicando: ["Em andamento", "tag"],
  falhou: ["Falhou", "tag tag-bad"],
  simulado: ["Simulado", "tag"],
};
// posts que já existem (ou podem existir) não são repetidos em lote
const DONE = ["publicado", "incerto", "publicando"];

export default function PublishTable({ rows, csrf, connected, simulate }: { rows: PublishRow[]; csrf: string; connected: Record<"instagram" | "facebook", boolean>; simulate: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [progress, setProgress] = useState("");
  const [busy, setBusy] = useState(false);

  const usable = (t: Target) => t === "site" || connected[t] || simulate;
  const canAdd = (r: PublishRow, t: Target) => (t === "site" ? !r.site : r.hasPhoto && !DONE.includes(r[t] ?? ""));
  const pending = (t: Target) => rows.filter((r) => picked.has(r.id) && canAdd(r, t));

  async function publish(t: Target, list: PublishRow[]) {
    if (!window.confirm(`Publicar ${list.length === 1 ? list[0].name : `${list.length} veículos`} no ${NAMES[t]}?`)) return;
    setBusy(true);
    const bad: string[] = [];
    for (const [i, r] of list.entries()) {
      setProgress(`${NAMES[t]}: ${i + 1} de ${list.length} · ${r.name}`);
      const body = new FormData();
      body.set("csrf", csrf);
      body.set("id", String(r.id));
      body.set("target", t);
      body.set("caption", r.caption);
      const res = await publishAction(body).catch(() => ({ status: "incerto" as const, message: "A conexão caiu. Confira antes de repetir." }));
      if (res.status === "falhou" || res.status === "incerto") bad.push(`${r.name}: ${res.message}`);
    }
    setBusy(false);
    setProgress(`${NAMES[t]}: ${list.length - bad.length} de ${list.length} concluído(s)${simulate && t !== "site" ? " em simulação, nada foi postado" : ""}.${bad.length ? ` Problemas: ${bad.join("; ")}` : ""}`);
    router.refresh();
  }

  async function unpublish(r: PublishRow) {
    if (!window.confirm(`Tirar ${r.name} do site?`)) return;
    const body = new FormData();
    body.set("csrf", csrf);
    body.set("id", String(r.id));
    body.set("what", "fora-do-site");
    await quickAction(body);
    router.refresh();
  }

  const toggle = (id: number) => setPicked((old) => {
    const next = new Set(old);
    if (!next.delete(id)) next.add(id);
    return next;
  });
  const badge = (status: string | null) => (status ? <span className={LABEL[status][1]}>{LABEL[status][0]}</span> : null);
  const cell = (r: PublishRow, t: Target, current: React.ReactNode) => {
    const add = usable(t) && canAdd(r, t);
    return (
      <>
        {current}{" "}
        {add && <button type="button" className="btn btn-ghost btn-sm" aria-label={`Adicionar ${r.name} no ${NAMES[t]}`} disabled={busy} onClick={() => publish(t, [r])}>+ Adicionar</button>}
        {!add && !current && <span className="muted">—</span>}
      </>
    );
  };

  return (
    <>
      <div className="page-actions" style={{ marginBottom: "1rem" }}>
        {(Object.keys(NAMES) as Target[]).map((t) => (
          <button key={t} type="button" className={`btn btn-sm ${t === "site" ? "btn-primary" : "btn-ghost"}`} disabled={busy || !usable(t) || pending(t).length === 0} onClick={() => publish(t, pending(t))}>
            {usable(t) ? `Publicar no ${NAMES[t]} (${pending(t).length})` : `${NAMES[t]}: não conectado`}
          </button>
        ))}
      </div>
      {progress && <div className="alert alert-ok" role="status">{progress}</div>}
      <div className="table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>
                <input type="checkbox" aria-label="Marcar todos" disabled={busy} checked={picked.size === rows.length && rows.length > 0} onChange={(e) => setPicked(new Set(e.target.checked ? rows.map((r) => r.id) : []))} />
              </th>
              <th>Veículo</th><th>Placa</th><th>Site</th><th>Instagram</th><th>Facebook</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><input type="checkbox" aria-label={`Marcar ${r.name}`} disabled={busy} checked={picked.has(r.id)} onChange={() => toggle(r.id)} /></td>
                <td><Link href={`/painel/veiculos/${r.id}?aba=publicar`}><strong>{r.name}</strong></Link>{!r.hasPhoto && <span className="tag">Sem foto</span>}</td>
                <td>{r.plate || "—"}</td>
                <td>{cell(r, "site", r.site && <><span className="tag tag-ok">Publicado</span> <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => unpublish(r)}>Tirar</button></>)}</td>
                <td>{cell(r, "instagram", badge(r.instagram))}</td>
                <td>{cell(r, "facebook", badge(r.facebook))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

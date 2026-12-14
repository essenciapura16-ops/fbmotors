import Link from "next/link";
import type { Option } from "@/lib/manage";
import { quickAction } from "../gestao";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "money" | "date" | "time" | "number" | "tel" | "email" | "select" | "textarea" | "checkbox";
  value?: string | number | boolean | null;
  options?: Option[];
  empty?: string; // texto da opção vazia do select
  required?: boolean;
  max?: number;
  full?: boolean;
  className?: string;
  hint?: string;
  list?: string[]; // sugestões de preenchimento
  placeholder?: string;
};

export const moneyValue = (cents: number | null | undefined) => (cents == null ? "" : (cents / 100).toFixed(2).replace(".", ","));

export function Fields({ fields }: { fields: Field[] }) {
  return (
    <div className="form-grid">
      {fields.map((f) => {
        const common = { id: f.name, name: f.name, className: "input", required: f.required };
        const value = f.value == null ? "" : String(f.value);
        if (f.type === "checkbox")
          return (
            <label key={f.name} className="check">
              <input type="checkbox" name={f.name} defaultChecked={Boolean(f.value)} /> {f.label}
            </label>
          );
        return (
          <div key={f.name} className={`field${f.full || f.type === "textarea" ? " full" : ""}${f.className ? ` ${f.className}` : ""}`}>
            <label htmlFor={f.name}>
              {f.label}
              {f.required && " *"}
            </label>
            {f.type === "select" ? (
              <select {...common} defaultValue={value}>
                {f.empty !== undefined && <option value="">{f.empty}</option>}
                {f.options?.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea {...common} rows={4} maxLength={f.max ?? 2000} defaultValue={value} />
            ) : (
              <input
                {...common}
                type={f.type === "money" ? "text" : (f.type ?? "text")}
                inputMode={f.type === "money" ? "decimal" : undefined}
                placeholder={f.placeholder ?? (f.type === "money" ? "0,00" : undefined)}
                maxLength={f.max ?? (f.type === "money" ? 16 : 120)}
                min={f.type === "number" ? 1 : undefined}
                defaultValue={value}
                list={f.list ? `${f.name}-list` : undefined}
                autoComplete="off"
              />
            )}
            {f.list && (
              <datalist id={`${f.name}-list`}>
                {f.list.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            )}
            {f.hint && <span className="muted publish-hint">{f.hint}</span>}
          </div>
        );
      })}
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="page-actions no-print">{children}</div>}
    </div>
  );
}

export function Tabs({ base, current, items }: { base: string; current: string; items: Option[] }) {
  return (
    <nav className="admin-tabs no-print" aria-label="Seções">
      {items.map(([key, label]) => (
        <Link key={key} href={`${base}${base.includes("?") ? "&" : "?"}aba=${key}`} aria-current={key === current ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Tile({ label, value, note, href }: { label: string; value: React.ReactNode; note?: string; href?: string }) {
  const body = (
    <>
      <span className="muted">{label}</span>
      <strong>{value}</strong>
      {note && <small className="muted">{note}</small>}
    </>
  );
  return href ? <Link href={href} className="tile">{body}</Link> : <div className="tile">{body}</div>;
}

/** Tabela simples; `null` numa linha vira célula vazia. */
export function Table({ head, rows, empty }: { head: string[]; rows: { key: React.Key; cells: React.ReactNode[]; tone?: "bad" | "off" }[]; empty: string }) {
  if (rows.length === 0) return <div className="empty">{empty}</div>;
  return (
    <div className="table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.tone ? `row-${r.tone}` : undefined}>
              {r.cells.map((c, i) => (
                <td key={i}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Quick({ csrf, id, what, value, label }: { csrf: string; id: number; what: string; value: boolean; label: string }) {
  return (
    <form action={quickAction}>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="what" value={what} />
      <input type="hidden" name="value" value={value ? "1" : "0"} />
      <button className="btn btn-ghost btn-sm" type="submit">
        {label}
      </button>
    </form>
  );
}

/** Link do WhatsApp só quando o número parece um celular/fixo com DDD. */
export function Phone({ value }: { value: string }) {
  if (!value) return <span className="muted">—</span>;
  const digits = value.length === 10 || value.length === 11 ? `55${value}` : value;
  return (
    <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer">
      {value.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3")}
    </a>
  );
}

export const Saved = ({ show }: { show: unknown }) => (show ? <div className="alert alert-ok">Salvo.</div> : null);

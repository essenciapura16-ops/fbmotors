"use client";

import { startTransition, useActionState } from "react";
import type { FormState } from "@/lib/action-guard";

/**
 * Formulário padrão do painel: mostra erro/sucesso e, se algo estiver errado, mantém o que foi digitado
 * (o envio automático do React limparia os campos).
 */
export default function ActionForm(props: {
  action: (prev: FormState, data: FormData) => Promise<FormState>;
  csrf: string;
  submit: string;
  confirm?: string;
  danger?: boolean;
  compact?: boolean;
  hidden?: Record<string, string | number | undefined>;
  children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(props.action, undefined);
  return (
    <form
      className={props.compact ? "form-inline" : "panel"}
      onSubmit={(e) => {
        e.preventDefault();
        if (props.confirm && !window.confirm(props.confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      <input type="hidden" name="csrf" value={props.csrf} />
      {Object.entries(props.hidden ?? {}).map(([k, v]) => (v === undefined ? null : <input key={k} type="hidden" name={k} value={v} />))}
      {props.children}
      <div className={props.compact ? undefined : "form-actions"}>
        <button className={`btn ${props.danger ? "btn-danger" : props.compact ? "btn-ghost" : "btn-primary"} ${props.compact ? "btn-sm" : ""}`} type="submit" disabled={pending}>
          {pending ? "Aguarde…" : props.submit}
        </button>
      </div>
      {state?.error && <div className="alert alert-error form-msg" role="alert">{state.error}</div>}
      {state?.ok && (
        <div className="alert alert-ok form-msg" role="status">
          {state.ok}
          {state.secret && <code className="secret">{state.secret}</code>}
        </div>
      )}
    </form>
  );
}

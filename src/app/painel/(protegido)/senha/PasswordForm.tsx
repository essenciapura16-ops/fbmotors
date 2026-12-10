"use client";

import { useActionState } from "react";
import { changePasswordAction } from "../../actions";

export default function PasswordForm({ csrf }: { csrf: string }) {
  const [state, action, pending] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="panel stack">
      <input type="hidden" name="csrf" value={csrf} />
      {state?.error && <div className="alert alert-error" role="alert">{state.error}</div>}
      {state?.ok && <div className="alert alert-ok">{state.ok}</div>}
      <div className="field">
        <label htmlFor="current">Senha atual</label>
        <input id="current" name="current" type="password" className="input" required maxLength={128} autoComplete="current-password" />
      </div>
      <div className="field">
        <label htmlFor="next">Nova senha</label>
        <input id="next" name="next" type="password" className="input" required minLength={12} maxLength={128} autoComplete="new-password" />
      </div>
      <div className="field">
        <label htmlFor="confirm">Confirmar nova senha</label>
        <input id="confirm" name="confirm" type="password" className="input" required minLength={12} maxLength={128} autoComplete="new-password" />
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Alterar senha"}
      </button>
    </form>
  );
}

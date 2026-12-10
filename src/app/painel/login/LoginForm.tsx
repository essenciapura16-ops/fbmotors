"use client";

import { useActionState } from "react";
import { loginAction } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="stack" noValidate={false}>
      {state?.error && (
        <div className="alert alert-error" role="alert">
          {state.error}
        </div>
      )}
      {/* honeypot anti-robô: invisível para pessoas */}
      <div className="hp" aria-hidden>
        <label htmlFor="website">Não preencha</label>
        <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="email">E-mail</label>
        <input
          key={state?.email ?? ""}
          id="email"
          name="email"
          type="email"
          className="input"
          required
          maxLength={254}
          autoComplete="username"
          defaultValue={state?.email}
        />
      </div>
      <div className="field">
        <label htmlFor="password">Senha</label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          required
          maxLength={256}
          autoComplete="current-password"
        />
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

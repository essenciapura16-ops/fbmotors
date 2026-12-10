"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitFinancing } from "@/app/(site)/financiamento/actions";
import { ageFrom, isValidCpf, isValidMobile, maskCpf, maskMoney, maskPhone } from "@/lib/br";
import { ArrowIcon } from "./icons";

type Errors = Record<string, string>;

/** Validação no navegador (a do servidor é a definitiva). */
function validate(f: FormData): Errors {
  const e: Errors = {};
  const nome = String(f.get("nome") ?? "").trim();
  if (nome.length < 3) e.nome = "Informe seu nome completo.";
  if (!isValidMobile(String(f.get("celular") ?? ""))) e.celular = "Celular inválido.";
  if (!isValidCpf(String(f.get("cpf") ?? ""))) e.cpf = "CPF inválido.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.get("email") ?? "").trim())) e.email = "E-mail inválido.";
  const age = ageFrom(String(f.get("nascimento") ?? ""));
  if (age === null || age < 18 || age > 100) e.nascimento = "É preciso ter 18 anos ou mais.";
  if (!String(f.get("entrada") ?? "")) e.entrada = "Preencha este campo.";
  if (f.get("aceite") !== "on") e.aceite = "É preciso concordar para enviar.";
  return e;
}

export default function FinancingForm({ veiculo, veiculoLabel }: { veiculo?: string; veiculoLabel?: string }) {
  const [state, action, pending] = useActionState(submitFinancing, undefined);
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [t, setT] = useState("");
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => setT(String(Date.now())), []);
  useEffect(() => {
    if (state?.ok) {
      setSent(true);
      form.current?.reset();
      setT(String(Date.now()));
      const id = setTimeout(() => setSent(false), 3000);
      return () => clearTimeout(id);
    }
    if (state?.fields) setErrors(state.fields);
  }, [state]);

  const mask = (fn: (v: string) => string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    e.target.value = fn(e.target.value);
  };
  const err = (k: string) => errors[k] && <span className="fin-err">{errors[k]}</span>;
  const maxDate = new Date(Date.now() - 18 * 365.25 * 864e5).toISOString().slice(0, 10);

  return (
    <form
      ref={form}
      action={action}
      className="fin-card"
      noValidate
      onSubmit={(e) => {
        const v = validate(new FormData(e.currentTarget));
        setErrors(v);
        if (Object.keys(v).length) e.preventDefault();
      }}
    >
      <h2 className="fin-title">Preencha os campos abaixo para consultar as opções de financiamento que temos.</h2>
      {veiculoLabel && (
        <p className="fin-vehicle">
          Veículo: <strong>{veiculoLabel}</strong>
        </p>
      )}

      <input type="hidden" name="t" value={t} />
      {veiculo && <input type="hidden" name="veiculo" value={veiculo} />}
      <div className="hp" aria-hidden>
        <label htmlFor="fin-empresa">Não preencha</label>
        <input id="fin-empresa" name="empresa" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="fin-grid">
        <label className={`fin-field${errors.nome ? " invalid" : ""}`}>
          <span>Nome completo:</span>
          <input name="nome" required minLength={3} maxLength={80} autoComplete="name" />
          {err("nome")}
        </label>
        <label className={`fin-field${errors.celular ? " invalid" : ""}`}>
          <span>Celular:</span>
          <input name="celular" required inputMode="numeric" maxLength={15} autoComplete="tel-national" onChange={mask(maskPhone)} />
          {err("celular")}
        </label>
        <label className={`fin-field${errors.cpf ? " invalid" : ""}`}>
          <span>CPF:</span>
          <input name="cpf" required inputMode="numeric" maxLength={14} autoComplete="off" onChange={mask(maskCpf)} />
          {err("cpf")}
        </label>
        <label className={`fin-field${errors.email ? " invalid" : ""}`}>
          <span>E-mail:</span>
          <input name="email" type="email" required maxLength={254} autoComplete="email" />
          {err("email")}
        </label>
      </div>
      <div className="fin-grid fin-grid-3">
        <label className={`fin-field${errors.nascimento ? " invalid" : ""}`}>
          <span>Data de nascimento:</span>
          <input name="nascimento" type="date" required min="1925-01-01" max={maxDate} autoComplete="bday" />
          {err("nascimento")}
        </label>
        <label className={`fin-field${errors.entrada ? " invalid" : ""}`}>
          <span>Valor de entrada:</span>
          <input name="entrada" required inputMode="numeric" maxLength={14} onChange={mask(maskMoney)} />
          {err("entrada")}
        </label>
        <label className="fin-field">
          <span>Nº parcelas:</span>
          <select name="parcelas" defaultValue="48">
            {["12", "24", "36", "48", "60"].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className={`fin-consent${errors.aceite ? " invalid" : ""}`}>
        <input type="checkbox" name="aceite" required />
        <span>
          Concordo com o envio dos meus dados à FB Motors para a simulação e análise de crédito, conforme a{" "}
          <Link href="/politica-de-privacidade" target="_blank">
            Política de Privacidade
          </Link>
          .
        </span>
      </label>
      {err("aceite")}

      {state?.error && !sent && (
        <p className="fin-alert" role="alert">
          {state.error}
        </p>
      )}
      <button className={`fin-submit${sent ? " sent" : ""}`} type="submit" disabled={pending || sent}>
        {sent ? "Mensagem enviada!" : pending ? "Enviando…" : (
          <>
            Simular financiamento <ArrowIcon />
          </>
        )}
      </button>
      <p className="fin-note" aria-live="polite">
        {sent
          ? "Recebemos sua solicitação. Nossa equipe vai entrar em contato pelo celular informado."
          : "Seus dados são enviados com segurança diretamente para a equipe da FB Motors e não ficam armazenados no site."}
      </p>
    </form>
  );
}

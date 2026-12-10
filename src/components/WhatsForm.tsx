"use client";

import { useState } from "react";
import { whatsappLink } from "@/config/site";

/**
 * Formulário do rodapé que NÃO envia nada ao servidor: apenas monta a mensagem e abre o
 * WhatsApp. Nenhum dado é armazenado pelo site (LGPD – minimização). Validação no navegador
 * e limpeza de caracteres de controle antes de montar o texto.
 */
const clean = (s: string, max: number) =>
  s.replace(/[\u0000-\u001F\u007F‪-‮⁦-⁩]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export default function WhatsForm() {
  const [error, setError] = useState("");

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nome = clean(String(f.get("nome") ?? ""), 60);
    const interesse = clean(String(f.get("interesse") ?? ""), 80);
    const assunto = clean(String(f.get("assunto") ?? ""), 40);
    const msg = clean(String(f.get("mensagem") ?? ""), 400);
    if (nome.length < 2) {
      setError("Informe seu nome.");
      return;
    }
    setError("");
    const text = [
      `Olá, FB Motors! Meu nome é ${nome}.`,
      assunto && `Assunto: ${assunto}.`,
      interesse && `Veículo de interesse: ${interesse}.`,
      msg,
    ]
      .filter(Boolean)
      .join(" ");
    window.open(whatsappLink(text), "_blank", "noopener,noreferrer");
  }

  return (
    <form className="whats-form" onSubmit={onSubmit} noValidate={false}>
      <input className="input" name="nome" placeholder="Seu nome" required minLength={2} maxLength={60} autoComplete="given-name" />
      <select className="input" name="assunto" defaultValue="Comprar um veículo" aria-label="Assunto">
        <option>Comprar um veículo</option>
        <option>Vender meu veículo</option>
        <option>Troca</option>
        <option>Financiamento</option>
      </select>
      <input className="input full" name="interesse" placeholder="Veículo de interesse (opcional)" maxLength={80} autoComplete="off" />
      <textarea className="input full" name="mensagem" placeholder="Mensagem (opcional)" maxLength={400} rows={3} />
      {error && (
        <p className="form-error full" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary full" type="submit">
        Enviar pelo WhatsApp
      </button>
      <p className="form-note full">
        Seus dados não ficam salvos no site: a mensagem é aberta no seu WhatsApp para você enviar.
      </p>
    </form>
  );
}

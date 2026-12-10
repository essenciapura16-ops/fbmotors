"use client";

import Link from "next/link";

/**
 * Página de erro genérica: nunca exibe a mensagem ou a pilha do erro ao visitante.
 * Em produção o Next já substitui a mensagem; o "digest" serve só para cruzar com os logs.
 */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="login-wrap">
      <div style={{ textAlign: "center", maxWidth: 480 }}>
        <span className="eyebrow">Algo deu errado</span>
        <h1 style={{ fontSize: "2rem" }}>Não foi possível carregar esta página</h1>
        <p className="muted">Tente novamente em instantes. Se o problema continuar, fale com a gente pelo WhatsApp.</p>
        {error.digest && <p className="muted" style={{ fontSize: "0.8rem" }}>Código: {error.digest}</p>}
        <div className="hero-actions" style={{ justifyContent: "center" }}>
          <button className="btn btn-primary" onClick={reset}>
            Tentar novamente
          </button>
          <Link href="/" className="btn btn-ghost">
            Página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}

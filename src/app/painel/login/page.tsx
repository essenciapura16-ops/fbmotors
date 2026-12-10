import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import LoginForm from "./LoginForm";

export default async function LoginPage() {
  if (await getSession()) redirect("/painel");
  return (
    <main className="login-wrap">
      <div className="panel login-card">
        <div className="logo" style={{ marginBottom: "1.2rem" }}>
          <span className="logo-mark" aria-hidden>
            FB
          </span>
          <span>
            FB <span className="light">MOTORS</span>
          </span>
        </div>
        <h1 style={{ fontSize: "1.4rem" }}>Acesso restrito</h1>
        <p className="muted" style={{ fontSize: "0.9rem" }}>
          Área exclusiva da equipe para gerenciar o estoque.
        </p>
        <LoginForm />
      </div>
    </main>
  );
}

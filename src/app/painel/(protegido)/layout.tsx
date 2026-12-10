import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../actions";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <>
      <header className="admin-bar">
        <div className="container">
          <Link href="/painel" className="logo" style={{ fontSize: "1.05rem" }}>
            <span className="logo-mark" aria-hidden>
              FB
            </span>
            Painel
          </Link>
          <nav aria-label="Painel">
            <Link href="/painel">Estoque</Link>
            <Link href="/painel/veiculos/novo">Novo veículo</Link>
            <Link href="/painel/senha">Senha</Link>
            <Link href="/" target="_blank">
              Ver site
            </Link>
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              {session.user.name}
            </span>
            <form action={logoutAction}>
              <input type="hidden" name="csrf" value={session.csrfToken} />
              <button className="btn btn-ghost btn-sm" type="submit">
                Sair
              </button>
            </form>
          </nav>
        </div>
      </header>
      <main className="admin-main container">{children}</main>
    </>
  );
}

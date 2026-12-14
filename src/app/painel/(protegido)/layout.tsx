import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../actions";
import AdminNav from "../ui/AdminNav";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  return (
    <div className="admin-layout">
      <aside className="side no-print">
        <Link href="/painel" className="logo" style={{ fontSize: "1.05rem" }}>
          <span className="logo-mark" aria-hidden>
            FB
          </span>
          Painel
        </Link>
        <AdminNav admin={session.user.role === "admin"} />
        <div className="side-foot">
          <span className="muted">
            {session.user.name} · {session.user.role === "admin" ? "Administrador" : "Vendedor"}
          </span>
          <Link href="/" target="_blank">
            Ver site ↗
          </Link>
          <form action={logoutAction}>
            <input type="hidden" name="csrf" value={session.csrfToken} />
            <button className="btn btn-ghost btn-sm" type="submit">
              Sair
            </button>
          </form>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}

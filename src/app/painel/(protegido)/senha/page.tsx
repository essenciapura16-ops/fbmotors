import { requireAdmin } from "@/lib/auth";
import PasswordForm from "./PasswordForm";

export default async function SenhaPage() {
  const session = await requireAdmin();
  return (
    <div style={{ maxWidth: 480 }}>
      <h1 style={{ fontSize: "1.8rem" }}>Alterar senha</h1>
      <p className="muted">Mínimo de 12 caracteres. Use uma frase longa ou um gerenciador de senhas.</p>
      <PasswordForm csrf={session.csrfToken} />
    </div>
  );
}

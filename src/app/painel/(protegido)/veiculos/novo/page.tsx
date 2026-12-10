import { requireAdmin } from "@/lib/auth";
import VehicleForm from "../VehicleForm";

export default async function NovoVeiculoPage() {
  const session = await requireAdmin();
  return (
    <>
      <h1 style={{ fontSize: "1.8rem" }}>Novo veículo</h1>
      <p className="muted">Depois de cadastrar, você poderá adicionar as fotos.</p>
      <VehicleForm csrf={session.csrfToken} />
    </>
  );
}

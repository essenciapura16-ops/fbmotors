import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { channelConfigured } from "@/lib/meta";
import VehicleForm from "../VehicleForm";

// publicar no Instagram leva alguns segundos por foto
export const maxDuration = 120;

export default async function NovoVeiculoPage() {
  const session = await requireAdmin();
  const connected = { instagram: channelConfigured("instagram"), facebook: channelConfigured("facebook") };
  return (
    <>
      <h1 style={{ fontSize: "1.8rem" }}>Novo veículo</h1>
      <p className="muted">Preencha os dados, escolha as fotos e marque onde publicar.</p>
      <VehicleForm csrf={session.csrfToken} networks={{ connected, simulate: !env.isProd && !connected.instagram && !connected.facebook }} />
    </>
  );
}

import Link from "next/link";
import { desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { defaultCaption } from "@/lib/caption";
import { env } from "@/lib/env";
import { internalMap } from "@/lib/manage";
import { channelConfigured } from "@/lib/meta";
import { adminListVehicles } from "@/lib/vehicles";
import { PageHead } from "../../ui/parts";
import PublishTable, { type PublishRow } from "./PublishTable";

export const maxDuration = 120;

export default async function PublicacoesPage() {
  const session = await requireAdmin();
  const s = schema.socialPosts;
  const db = await getDb();
  const [all, internal, posts] = await Promise.all([
    adminListVehicles(),
    internalMap(),
    db.select({ vehicleId: s.vehicleId, channel: s.channel, status: s.status }).from(s).orderBy(desc(s.id)),
  ]);
  const last = (id: number, channel: string) => {
    const own = posts.filter((p) => p.vehicleId === id && p.channel === channel);
    return (own.find((p) => p.status !== "falhou" && p.status !== "simulado") ?? own[0])?.status ?? null;
  };
  const rows: PublishRow[] = all
    .filter((v) => v.status !== "vendido")
    .sort((a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`, "pt-BR"))
    .map((v) => ({
      id: v.id,
      name: `${v.brand} ${v.model} ${v.yearModel}`,
      plate: internal.get(v.id)?.plate ?? "",
      hasPhoto: v.photos.length > 0,
      caption: defaultCaption(v),
      site: v.published,
      instagram: last(v.id, "instagram"),
      facebook: last(v.id, "facebook"),
    }));
  const connected = { instagram: channelConfigured("instagram"), facebook: channelConfigured("facebook") };
  return (
    <>
      <PageHead title="Publicações" sub="Onde cada veículo está publicado. Use “+ Adicionar” em um veículo ou marque vários e publique de uma vez.">
        <Link href="/painel/veiculos/novo" className="btn btn-primary btn-sm">+ Novo veículo</Link>
      </PageHead>
      {env.isProd && !(connected.instagram && connected.facebook) && (
        <p className="muted">Falta conectar a conta da loja na Meta. Depois disso, o botão “+ Adicionar” aparece também nas colunas Instagram e Facebook.</p>
      )}
      <PublishTable rows={rows} csrf={session.csrfToken} connected={connected} simulate={!env.isProd && !connected.instagram && !connected.facebook} />
    </>
  );
}

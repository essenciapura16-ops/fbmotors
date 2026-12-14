import "server-only";
import { and, desc, eq, lt } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { SocialChannel, SocialPost } from "@/db/schema";
import { env } from "@/lib/env";
import { socialJpeg } from "@/lib/images";
import { log } from "@/lib/log";
import { channelConfigured, MAX_SOCIAL_PHOTOS, MetaUncertain, MetaError, publishFacebook, publishInstagram } from "@/lib/meta";
import { deleteTempJpegs, loadImage, saveTempJpeg } from "@/lib/storage";
import type { VehicleWithPhotos } from "@/lib/vehicles";

const s = schema.socialPosts;
const STALE_MS = 10 * 60_000;

export type ChannelResult = { status: "publicado" | "simulado" | "falhou" | "incerto"; message?: string; permalink?: string | null };

/** Publicação interrompida no meio (ex.: queda do servidor) vira "incerto", nunca "falhou". */
async function expireStale(vehicleId: number) {
  const db = await getDb();
  await db
    .update(s)
    .set({ status: "incerto" })
    .where(and(eq(s.vehicleId, vehicleId), eq(s.status, "publicando"), lt(s.createdAt, new Date(Date.now() - STALE_MS))));
}

export async function socialHistory(vehicleId: number): Promise<SocialPost[]> {
  await expireStale(vehicleId);
  const db = await getDb();
  return db.select().from(s).where(eq(s.vehicleId, vehicleId)).orderBy(desc(s.id)).limit(20);
}

export async function publishSocial(v: VehicleWithPhotos, channel: SocialChannel, caption: string, repost: boolean): Promise<ChannelResult> {
  const configured = channelConfigured(channel);
  if (!configured && env.isProd) return { status: "falhou", message: "Esta rede ainda não está conectada." };
  if (v.photos.length === 0) return { status: "falhou", message: "Adicione ao menos uma foto." };
  if (v.status === "vendido") return { status: "falhou", message: "O veículo está marcado como vendido." };

  const last = (await socialHistory(v.id)).find((p) => p.channel === channel && p.status !== "falhou" && p.status !== "simulado");
  if (last?.status === "publicando") return { status: "falhou", message: "Já existe uma publicação em andamento." };
  if (last && !repost) {
    return last.status === "incerto"
      ? { status: "incerto", message: "A tentativa anterior pode ter sido publicada. Confira a rede antes de repetir." }
      : { status: "falhou", message: "Este veículo já foi publicado nesta rede." };
  }

  const db = await getDb();
  // o índice único parcial decide quem publica quando dois pedidos chegam juntos
  const [row] = await db.insert(s).values({ vehicleId: v.id, channel, status: "publicando", caption }).onConflictDoNothing().returning({ id: s.id });
  if (!row) return { status: "falhou", message: "Já existe uma publicação em andamento." };

  const temp: string[] = [];
  let result: ChannelResult;
  try {
    for (const photo of v.photos.slice(0, MAX_SOCIAL_PHOTOS)) {
      const jpeg = await socialJpeg(await loadImage(photo));
      if (configured) temp.push(await saveTempJpeg(jpeg));
    }
    if (!configured) result = { status: "simulado" };
    else {
      const permalink = channel === "instagram" ? await publishInstagram(temp, caption) : await publishFacebook(temp, caption);
      result = { status: "publicado", permalink };
    }
  } catch (err) {
    if (err instanceof MetaUncertain) {
      result = { status: "incerto", message: "A Meta não confirmou o resultado. Confira a rede antes de tentar de novo." };
    } else {
      if (!(err instanceof MetaError)) log.error("social.error", { channel, err });
      result = { status: "falhou", message: err instanceof MetaError ? err.message : "Não foi possível preparar as fotos." };
    }
  }
  await db
    .update(s)
    .set({ status: result.status, permalink: result.permalink ?? null, error: result.message ?? null })
    .where(eq(s.id, row.id));
  await deleteTempJpegs(temp).catch((err) => log.warn("social.cleanup", { err }));
  return result;
}

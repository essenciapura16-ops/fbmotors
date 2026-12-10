import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { audit, csrfMatches, getSession } from "@/lib/auth";
import { MAX_UPLOAD_BYTES, processVehicleImage } from "@/lib/images";
import { log } from "@/lib/log";
import { hit } from "@/lib/rate-limit";
import { assertSameOrigin, SecurityError } from "@/lib/request";
import { deleteImage, saveImage } from "@/lib/storage";

/**
 * Upload de UMA foto por requisição (limite da Vercel: 4,5 MB por requisição).
 * Proteções: mesma origem, sessão válida, token CSRF no cabeçalho, rate limit,
 * limite de tamanho, checagem de assinatura do arquivo e recodificação da imagem.
 * Não há cabeçalhos CORS: navegadores de outros sites não conseguem chamar esta rota.
 */
const MAX_PHOTOS_PER_VEHICLE = 30;
const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  try {
    await assertSameOrigin();
    const session = await getSession();
    if (!session) return json(401, { error: "Sessão expirada. Entre novamente." });
    if (!csrfMatches(session, req.headers.get("x-csrf-token"))) throw new SecurityError("csrf");

    const rl = await hit(`upload:user:${session.user.id}`, 60, 10 * 60);
    if (!rl.allowed) return json(429, { error: "Muitos envios. Aguarde alguns minutos." });

    const len = Number(req.headers.get("content-length") ?? "0");
    if (!len || len > MAX_UPLOAD_BYTES + 64 * 1024) return json(413, { error: "Arquivo muito grande (máx. 4 MB)." });

    const form = await req.formData();
    const vehicleId = Number(form.get("vehicleId"));
    const file = form.get("file");
    if (!Number.isSafeInteger(vehicleId) || vehicleId <= 0 || !(file instanceof File)) {
      return json(400, { error: "Envio inválido." });
    }
    if (file.size > MAX_UPLOAD_BYTES) return json(413, { error: "Arquivo muito grande (máx. 4 MB)." });

    const db = await getDb();
    const [vehicle] = await db
      .select({ id: schema.vehicles.id })
      .from(schema.vehicles)
      .where(eq(schema.vehicles.id, vehicleId))
      .limit(1);
    if (!vehicle) return json(404, { error: "Veículo não encontrado." });

    const [{ count, maxPos }] = await db
      .select({
        count: sql<number>`count(*)::int`,
        maxPos: sql<number>`coalesce(max(${schema.vehiclePhotos.position}), -1)::int`,
      })
      .from(schema.vehiclePhotos)
      .where(eq(schema.vehiclePhotos.vehicleId, vehicleId));
    if (count >= MAX_PHOTOS_PER_VEHICLE) return json(400, { error: `Limite de ${MAX_PHOTOS_PER_VEHICLE} fotos por veículo.` });

    let processed;
    try {
      processed = await processVehicleImage(Buffer.from(await file.arrayBuffer()));
    } catch {
      return json(415, { error: "Formato não suportado. Envie JPG, PNG ou WebP." });
    }

    const stored = await saveImage(processed.data, processed.thumb);
    try {
      await db.insert(schema.vehiclePhotos).values({
        vehicleId,
        url: stored.url,
        storageKey: stored.key,
        position: maxPos + 1,
        width: processed.width,
        height: processed.height,
      });
    } catch (err) {
      await deleteImage(stored.key).catch(() => undefined);
      throw err;
    }
    await audit(session.user.id, "foto_enviada", `#${vehicleId}`);
    revalidatePath("/", "layout");
    return json(201, { ok: true });
  } catch (err) {
    if (err instanceof SecurityError) {
      log.warn("security.blocked", { event: "upload", reason: err.reason });
      return json(403, { error: "Requisição bloqueada. Recarregue a página." });
    }
    log.error("upload.error", { err });
    return json(500, { error: "Não foi possível enviar a foto." });
  }
}

// Qualquer outro método é recusado.
export function GET() {
  return json(405, { error: "Método não permitido" });
}

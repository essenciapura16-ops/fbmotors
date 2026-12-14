import "server-only";
import type { SocialChannel } from "@/db/schema";
import { env } from "@/lib/env";
import { log } from "@/lib/log";

/**
 * Publicação pela API oficial da Meta (Graph API). O token fica só no servidor e vai no
 * cabeçalho Authorization – nunca na URL, que costuma parar em registros de acesso.
 */
export const MAX_SOCIAL_PHOTOS = 10;

/** A Meta recusou, e com certeza nada foi publicado. */
export class MetaError extends Error {}
/** O pedido final foi enviado, mas não houve confirmação: pode ter sido publicado. */
export class MetaUncertain extends Error {}

export function channelConfigured(channel: SocialChannel): boolean {
  const { token, pageId, igUserId } = env.meta;
  return Boolean(token && pageId && (channel === "facebook" || igUserId));
}

type GraphError = { code?: number; error_subcode?: number; type?: string };

function friendly(e: GraphError): string {
  if (e.code === 190) return "A conexão com a Meta expirou ou foi removida. É preciso gerar um novo token.";
  if (e.code === 10 || (e.code !== undefined && e.code >= 200 && e.code < 300)) return "A Meta não deu permissão para publicar nesta conta.";
  if (e.code === 4 || e.code === 9 || e.code === 17 || e.code === 32) return "Limite de publicações da Meta atingido. Tente mais tarde.";
  if (e.code === 9004 || e.code === 36003) return "A Meta não aceitou uma das fotos.";
  return `A Meta recusou a publicação${e.code !== undefined ? ` (código ${e.code})` : ""}.`;
}

async function graph<T>(token: string, path: string, body?: Record<string, string>, final = false): Promise<T> {
  // só a chamada que publica de fato pode deixar o resultado em dúvida
  const lost = (msg: string) => (final ? new MetaUncertain(msg) : new MetaError(msg));
  let res: Response;
  let data: T & { error?: GraphError };
  try {
    res = await fetch(`https://graph.facebook.com/${env.meta.version}/${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${token}` },
      body: body ? new URLSearchParams(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    data = await res.json();
  } catch (err) {
    log.error("meta.network", { final, err });
    throw lost("Não houve resposta da Meta.");
  }
  if (!res.ok || data.error) {
    const e = data.error ?? {};
    log.error("meta.rejected", { status: res.status, code: e.code, subcode: e.error_subcode, type: e.type, final });
    throw res.status >= 500 ? lost("A Meta está com instabilidade.") : new MetaError(friendly(e));
  }
  return data;
}

async function pageToken(): Promise<string> {
  const r = await graph<{ access_token?: string }>(env.meta.token, `${env.meta.pageId}?fields=access_token`);
  if (!r.access_token) throw new MetaError("A Meta não liberou o acesso à Página.");
  return r.access_token;
}

/** Link do post; é só um extra, então uma falha aqui não invalida a publicação. */
async function permalink(token: string, id: string, field: "permalink" | "permalink_url"): Promise<string | null> {
  const r = await graph<Record<string, string>>(token, `${id}?fields=${field}`).catch(() => null);
  const url = r?.[field];
  return url && /^https:\/\/(www\.)?(instagram|facebook)\.com\//.test(url) ? url : null;
}

const containerStatus = (token: string, id: string) =>
  graph<{ status_code: string }>(token, `${id}?fields=status_code`).then((r) => r.status_code);

async function waitReady(token: string, id: string, deadline: number): Promise<void> {
  for (;;) {
    const status = await containerStatus(token, id);
    if (status === "FINISHED") return;
    if (status !== "IN_PROGRESS") throw new MetaError("O Instagram não conseguiu processar as fotos.");
    if (Date.now() > deadline) throw new MetaError("O Instagram demorou demais para processar as fotos.");
    await new Promise((r) => setTimeout(r, 2500));
  }
}

export async function publishInstagram(images: string[], caption: string): Promise<string | null> {
  const token = await pageToken();
  const ig = env.meta.igUserId;
  const deadline = Date.now() + 50_000;
  let creation: string;
  if (images.length === 1) {
    creation = (await graph<{ id: string }>(token, `${ig}/media`, { image_url: images[0], caption })).id;
  } else {
    const items = await Promise.all(
      images.map((image_url) => graph<{ id: string }>(token, `${ig}/media`, { image_url, is_carousel_item: "true" })),
    );
    await Promise.all(items.map((i) => waitReady(token, i.id, deadline)));
    creation = (
      await graph<{ id: string }>(token, `${ig}/media`, {
        media_type: "CAROUSEL",
        children: items.map((i) => i.id).join(","),
        caption,
      })
    ).id;
  }
  await waitReady(token, creation, deadline);
  try {
    const post = await graph<{ id: string }>(token, `${ig}/media_publish`, { creation_id: creation }, true);
    return await permalink(token, post.id, "permalink");
  } catch (err) {
    // sem resposta: pergunta ao próprio Instagram se o post saiu
    if (err instanceof MetaUncertain && (await containerStatus(token, creation).catch(() => "")) === "PUBLISHED") return null;
    throw err;
  }
}

export async function publishFacebook(images: string[], message: string): Promise<string | null> {
  const token = await pageToken();
  const page = env.meta.pageId;
  const photos = await Promise.all(
    images.map((url) => graph<{ id: string }>(token, `${page}/photos`, { url, published: "false" })),
  );
  const post = await graph<{ id: string }>(
    token,
    `${page}/feed`,
    { message, attached_media: JSON.stringify(photos.map((p) => ({ media_fbid: p.id }))) },
    true,
  );
  return permalink(token, post.id, "permalink_url");
}

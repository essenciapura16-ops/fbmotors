import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@/lib/env";
import { thumbOf } from "@/lib/thumb";

/**
 * Armazenamento das fotos.
 * - Produção: Vercel Blob (token só no servidor).
 * - Desenvolvimento: pasta .data/uploads, servida por /api/media/[arquivo].
 * Os nomes dos arquivos são sempre gerados pelo servidor (UUID) – nunca vêm do usuário.
 * Cada foto tem uma miniatura "<nome>-t.webp" (usada nos cards), no mesmo local.
 */
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
export const LOCAL_NAME = /^[0-9a-f-]{36}(-t)?\.webp$/;

async function put1(name: string, data: Buffer): Promise<string> {
  if (env.blobToken) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`veiculos/${name}`, data, {
      access: "public",
      contentType: "image/webp",
      token: env.blobToken,
      addRandomSuffix: false,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
    });
    return blob.url;
  }
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, name), data);
  return `/api/media/${name}`;
}

export async function saveImage(data: Buffer, thumb: Buffer): Promise<{ url: string; key: string }> {
  const id = randomUUID();
  const url = await put1(`${id}.webp`, data);
  await put1(`${id}-t.webp`, thumb);
  return { url, key: env.blobToken ? url : `${id}.webp` };
}

/** Lê a foto original do veículo, só do nosso próprio armazenamento. */
export async function loadImage(photo: { url: string; storageKey: string }): Promise<Buffer> {
  if (photo.storageKey.startsWith("https://")) {
    if (!new URL(photo.storageKey).hostname.endsWith(".public.blob.vercel-storage.com")) throw new Error("origem da foto");
    const res = await fetch(photo.storageKey, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error("foto indisponível");
    return Buffer.from(await res.arrayBuffer());
  }
  if (!LOCAL_NAME.test(photo.storageKey)) throw new Error("foto inválida");
  return readFile(path.join(LOCAL_DIR, photo.storageKey));
}

/** Cópia pública e temporária em JPEG: o Instagram só aceita JPEG e baixa a foto pelo endereço. */
export async function saveTempJpeg(data: Buffer): Promise<string> {
  const { put } = await import("@vercel/blob");
  const blob = await put(`social/${randomUUID()}.jpg`, data, {
    access: "public",
    contentType: "image/jpeg",
    token: env.blobToken,
    addRandomSuffix: false,
  });
  return blob.url;
}

export async function deleteTempJpegs(urls: string[]): Promise<void> {
  if (urls.length === 0) return;
  const { del } = await import("@vercel/blob");
  await del(urls, { token: env.blobToken });
}

export async function deleteImage(key: string): Promise<void> {
  if (key.startsWith("https://")) {
    if (!env.blobToken) return;
    const { del } = await import("@vercel/blob");
    await del([key, thumbOf(key)], { token: env.blobToken });
    return;
  }
  if (!LOCAL_NAME.test(key)) return;
  await unlink(path.join(LOCAL_DIR, key)).catch(() => undefined);
  await unlink(path.join(LOCAL_DIR, thumbOf(key))).catch(() => undefined);
}

export async function readLocalImage(name: string): Promise<Buffer | null> {
  if (env.isProd || !LOCAL_NAME.test(name)) return null; // regex impede path traversal
  return readFile(path.join(LOCAL_DIR, name)).catch(() => null);
}

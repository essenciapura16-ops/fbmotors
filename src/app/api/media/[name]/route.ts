import { readLocalImage } from "@/lib/storage";

/** Serve fotos salvas localmente – SOMENTE em desenvolvimento (em produção as fotos ficam no Vercel Blob). */
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params;
  const data = await readLocalImage(name);
  if (!data) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      // nomes são UUIDs: o conteúdo de um arquivo nunca muda
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

import type { MetadataRoute } from "next";
import { listAllForSitemap } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const statics = ["", "/estoque", "/financiamento", "/sobre", "/contato", "/politica-de-privacidade", "/politica-de-cookies"];
  let vehicles: { slug: string; updatedAt: Date }[] = [];
  try {
    vehicles = await listAllForSitemap();
  } catch {
    vehicles = [];
  }
  return [
    ...statics.map((p) => ({ url: base + p, changeFrequency: "weekly" as const })),
    ...vehicles.map((v) => ({ url: `${base}/veiculo/${v.slug}`, lastModified: v.updatedAt })),
  ];
}

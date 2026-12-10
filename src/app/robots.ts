import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return {
    // /painel e /api também têm X-Robots-Tag: noindex; robots.txt não é controle de acesso.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/painel", "/api/"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}

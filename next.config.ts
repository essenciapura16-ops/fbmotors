import type { NextConfig } from "next";

/**
 * Cabeçalhos de segurança aplicados a TODAS as respostas.
 * A Content-Security-Policy é gerada por requisição (com nonce) em src/proxy.ts.
 */
const securityHeaders = [
  // Força HTTPS por 2 anos, inclusive subdomínios (a Vercel já redireciona HTTP → HTTPS).
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Anti-clickjacking (redundante com frame-ancestors 'none' da CSP, para navegadores antigos).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const privateHeaders = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
  { key: "Cache-Control", value: "no-store, max-age=0" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false, // não revela "X-Powered-By: Next.js"
  reactStrictMode: true,
  productionBrowserSourceMaps: false, // não publica o código-fonte original
  serverExternalPackages: ["@node-rs/argon2", "sharp", "@electric-sql/pglite", "postgres"],
  experimental: {
    serverActions: {
      bodySizeLimit: "1mb",
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/painel/:path*", headers: privateHeaders },
      { source: "/painel", headers: privateHeaders },
      { source: "/api/:path*", headers: privateHeaders },
    ];
  },
};

export default nextConfig;

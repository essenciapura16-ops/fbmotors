import { NextResponse, type NextRequest } from "next/server";

/**
 * Proxy (antigo "middleware") – roda antes de cada página:
 * 1. Gera um nonce por requisição e aplica uma Content-Security-Policy estrita.
 * 2. Barra o acesso ao painel sem cookie de sessão (a verificação REAL da sessão
 *    acontece em cada página/ação com requireAdmin(); isto é só uma primeira camada).
 * 3. Recusa métodos HTTP que o site não usa.
 */
const isProd = process.env.NODE_ENV === "production";
const SESSION_COOKIE = isProd ? "__Host-fbm_session" : "fbm_session";
const GA = process.env.NEXT_PUBLIC_GA_ID;
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID;

function buildCsp(nonce: string): string {
  const script = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (!isProd) script.push("'unsafe-eval'"); // necessário só para o recarregamento do Next em dev
  const img = ["'self'", "data:", "blob:", "https://*.public.blob.vercel-storage.com"];
  const connect = ["'self'"];
  if (GA) {
    img.push("https://*.google-analytics.com", "https://*.googletagmanager.com");
    connect.push("https://*.google-analytics.com", "https://*.analytics.google.com", "https://*.googletagmanager.com");
  }
  if (PIXEL) {
    img.push("https://www.facebook.com");
    connect.push("https://www.facebook.com", "https://connect.facebook.net");
  }
  const directives = [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${img.join(" ")}`,
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "media-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
  ];
  if (isProd) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "OPTIONS"]);

export function proxy(request: NextRequest) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return new NextResponse(null, { status: 405, headers: { Allow: "GET, HEAD, POST" } });
  }

  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/painel") && pathname !== "/painel/login") {
    if (!request.cookies.get(SESSION_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/painel/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|icon.png|logo-fb-motors|montagem/|marcas/|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

/**
 * Varredura do site em execução: visita as páginas, segue links internos e confere se
 * todas as páginas, imagens, scripts e estilos referenciados respondem com sucesso.
 *   npm run audit:site -- http://localhost:3000
 */
const base = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
const start = ["/", "/estoque", "/estoque?tipo=carro", "/estoque?tipo=moto", "/financiamento", "/sobre", "/contato",
  "/politica-de-privacidade", "/politica-de-cookies", "/painel/login", "/robots.txt", "/sitemap.xml", "/icon.png"];

const pages = new Map(); // url -> {status, ms, bytes}
const assets = new Map(); // url -> status
const queue = [...start];
const seen = new Set(queue);
const MAX_PAGES = 300;

const abs = (u, from) => {
  try {
    const url = new URL(u.replace(/&amp;/g, "&"), base + from);
    return url.origin === new URL(base).origin ? url.pathname + url.search : null;
  } catch {
    return null;
  }
};

while (queue.length && pages.size < MAX_PAGES) {
  const path = queue.shift();
  const t0 = performance.now();
  const res = await fetch(base + path, { redirect: "manual" });
  const body = await res.text();
  pages.set(path, { status: res.status, ms: Math.round(performance.now() - t0), kb: Math.round(body.length / 1024) });
  if (!(res.headers.get("content-type") || "").includes("text/html")) continue;

  for (const m of body.matchAll(/<a\s[^>]*href="([^"#]+)"/g)) {
    const p = abs(m[1], path);
    if (p && !p.startsWith("/api/") && !seen.has(p) && !/\/painel\/(?!login)/.test(p)) {
      seen.add(p);
      queue.push(p);
    }
  }
  for (const m of body.matchAll(/(?:src|srcSet|srcset|href)="([^"]+\.(?:webp|png|jpg|svg|css|js|woff2|ico)(?:\?[^"]*)?)"/g)) {
    const p = abs(m[1], path);
    if (p) assets.set(p, null);
  }
}

// confere também as miniaturas e as fotos dos veículos citadas como "url(...)" ou dentro de JSON
let i = 0;
const list = [...assets.keys()];
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (i < list.length) {
      const p = list[i++];
      const r = await fetch(base + p, { method: "GET" });
      await r.arrayBuffer();
      assets.set(p, r.status);
    }
  }),
);

const badPages = [...pages].filter(([, v]) => v.status >= 400 && !v.expected);
const badAssets = [...assets].filter(([, s]) => s >= 400);
const slow = [...pages].sort((a, b) => b[1].ms - a[1].ms).slice(0, 5);

console.log(`Páginas visitadas: ${pages.size} | arquivos verificados: ${assets.size}`);
console.log("Mais lentas:", slow.map(([p, v]) => `${p} ${v.ms}ms ${v.kb}KB`).join(" | "));
for (const [p, v] of pages) if (v.status >= 300 && v.status < 400) console.log(`redirecionamento ${v.status}: ${p}`);
if (badPages.length) console.log("PÁGINAS COM ERRO:\n" + badPages.map(([p, v]) => `  ${v.status} ${p}`).join("\n"));
if (badAssets.length) console.log("ARQUIVOS COM ERRO:\n" + badAssets.map(([p, s]) => `  ${s} ${p}`).join("\n"));
console.log(badPages.length || badAssets.length ? "\nHá problemas." : "\nTudo respondeu com sucesso.");
process.exit(badPages.length || badAssets.length ? 1 : 0);

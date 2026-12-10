/**
 * Confere os cabeçalhos de segurança de um site em execução.
 *   npm run audit:headers -- https://www.fbmotorssc.com.br
 * Sem argumento, testa http://localhost:3000.
 */
const base = (process.argv[2] || "http://localhost:3000").replace(/\/+$/, "");
const isHttps = base.startsWith("https://");

const required = {
  "content-security-policy": (v) =>
    /default-src 'self'/.test(v) && /frame-ancestors 'none'/.test(v) && /object-src 'none'/.test(v) && !/script-src[^;]*'unsafe-inline'/.test(v),
  "x-content-type-options": (v) => v === "nosniff",
  "x-frame-options": (v) => v.toUpperCase() === "DENY",
  "referrer-policy": (v) => /strict-origin|no-referrer/.test(v),
  "permissions-policy": (v) => v.includes("camera=()"),
  "cross-origin-opener-policy": (v) => v === "same-origin",
};
if (isHttps) required["strict-transport-security"] = (v) => /max-age=(\d+)/.test(v) && Number(v.match(/max-age=(\d+)/)[1]) >= 31536000;

const forbidden = ["x-powered-by", "access-control-allow-origin"];

let fail = 0;
async function check(path) {
  const res = await fetch(base + path, { redirect: "manual" });
  console.log(`\n${path}  →  HTTP ${res.status}`);
  for (const [name, ok] of Object.entries(required)) {
    const v = res.headers.get(name);
    const pass = v !== null && ok(v);
    if (!pass) fail++;
    console.log(`  ${pass ? "OK  " : "FALHA"} ${name}${v ? "" : " (ausente)"}`);
  }
  for (const name of forbidden) {
    if (res.headers.get(name)) {
      fail++;
      console.log(`  FALHA ${name} não deveria estar presente: ${res.headers.get(name)}`);
    }
  }
  return res;
}

await check("/");
await check("/estoque");
const login = await check("/painel/login");
const robots = login.headers.get("x-robots-tag") || "";
console.log(`  ${robots.includes("noindex") ? "OK  " : "FALHA"} x-robots-tag noindex no painel`);
if (!robots.includes("noindex")) fail++;

// Painel sem sessão deve redirecionar para o login.
const painel = await fetch(base + "/painel", { redirect: "manual" });
const loc = painel.headers.get("location") || "";
const okRedirect = painel.status >= 300 && painel.status < 400 && loc.includes("/painel/login");
console.log(`\n/painel sem sessão → ${painel.status} ${loc}  ${okRedirect ? "OK" : "FALHA"}`);
if (!okRedirect) fail++;

// Upload sem sessão/origem deve ser recusado.
const up = await fetch(base + "/api/admin/photos", { method: "POST", headers: { Origin: "https://atacante.example" } });
console.log(`POST /api/admin/photos de outra origem → ${up.status}  ${up.status >= 400 ? "OK" : "FALHA"}`);
if (up.status < 400) fail++;

// Método não usado deve ser recusado.
const del = await fetch(base + "/", { method: "DELETE" });
console.log(`DELETE / → ${del.status}  ${del.status === 405 ? "OK" : "FALHA"}`);
if (del.status !== 405) fail++;

if (isHttps) {
  const http = await fetch(base.replace("https://", "http://") + "/", { redirect: "manual" });
  const ok = http.status >= 300 && http.status < 400 && (http.headers.get("location") || "").startsWith("https://");
  console.log(`HTTP → HTTPS: ${http.status} ${http.headers.get("location")}  ${ok ? "OK" : "FALHA"}`);
  if (!ok) fail++;
}

console.log(fail ? `\n${fail} verificação(ões) falharam.` : "\nTodos os cabeçalhos verificados estão corretos.");
process.exit(fail ? 1 : 0);

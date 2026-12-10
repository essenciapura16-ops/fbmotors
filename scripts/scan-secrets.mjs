/**
 * Varredura simples de credenciais expostas:
 * 1. no código-fonte (exceto node_modules, .next, .data);
 * 2. no código ENVIADO ao navegador (.next/static) – depois de `npm run build`.
 * Não substitui ferramentas dedicadas (ex.: gitleaks), mas pega os casos comuns.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import path from "node:path";

const PATTERNS = [
  ["Chave privada", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["URL de banco com senha", /postgres(?:ql)?:\/\/[^:\s"'`]+:[^@\s"'`]{6,}@/],
  ["Token Vercel Blob", /vercel_blob_rw_[A-Za-z0-9]{10,}/],
  ["Chave AWS", /AKIA[0-9A-Z]{16}/],
  ["Token GitHub", /gh[pousr]_[A-Za-z0-9]{30,}/],
  ["Chave Stripe/semelhante", /sk_(live|test)_[A-Za-z0-9]{16,}/],
  ["Token Slack", /xox[abpr]-[A-Za-z0-9-]{10,}/],
  ["Hash Argon2", /\$argon2id\$v=\d+\$m=/],
];
const SKIP_DIRS = new Set(["node_modules", ".git", ".data", ".vercel"]);
const TEXT_EXT = /\.(m?[jt]sx?|json|css|html|md|env.*|ya?ml|txt|sql|svg)$/i;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (TEXT_EXT.test(name) || name.startsWith(".env")) out.push(full);
  }
  return out;
}

let findings = 0;
function scan(files, label) {
  for (const file of files) {
    if (file.endsWith("scan-secrets.mjs")) continue;
    const text = readFileSync(file, "utf8");
    for (const [what, re] of PATTERNS) {
      if (re.test(text)) {
        findings++;
        console.log(`[${label}] ${what}: ${path.relative(process.cwd(), file)}`);
      }
    }
  }
}

const root = process.cwd();
scan(
  walk(root).filter((f) => !f.includes(`${path.sep}.next${path.sep}`)),
  "fonte",
);

const clientDir = path.join(root, ".next", "static");
if (existsSync(clientDir)) {
  const files = walk(clientDir);
  scan(files, "navegador");
  // Nomes de variáveis secretas não podem aparecer no bundle do cliente.
  for (const file of files) {
    const t = readFileSync(file, "utf8");
    for (const name of ["DATABASE_URL", "RATE_LIMIT_SECRET", "BLOB_READ_WRITE_TOKEN"]) {
      if (t.includes(name)) {
        findings++;
        console.log(`[navegador] referência a ${name}: ${path.relative(root, file)}`);
      }
    }
  }
} else {
  console.log("(rode `npm run build` antes para verificar também o código enviado ao navegador)");
}

const envFiles = readdirSync(root).filter((f) => f.startsWith(".env") && f !== ".env.example");
if (envFiles.length) console.log(`Aviso: arquivos ${envFiles.join(", ")} existem localmente – confirme que estão no .gitignore.`);

console.log(findings ? `\n${findings} possível(is) exposição(ões) encontrada(s).` : "\nNenhuma credencial exposta encontrada.");
process.exit(findings ? 1 : 0);

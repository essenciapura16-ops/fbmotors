/**
 * Cria (ou redefine a senha de) um usuário do painel.
 *
 *   npm run admin:create -- email@empresa.com "Nome da Pessoa"
 *
 * Não existe cadastro público: contas nascem por este script ou em Painel → Usuários (só administrador).
 * A senha é gerada aleatoriamente e exibida UMA vez – anote-a e troque pelo painel.
 * (Evita digitar senhas na linha de comando, onde ficariam no histórico do terminal.)
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword } from "../src/lib/password.ts";
import { connect, schema } from "./db.ts";

const [emailArg, ...nameParts] = process.argv.slice(2);
const email = (emailArg ?? "").trim().toLowerCase();
const name = nameParts.join(" ").trim() || "Administrador";

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Uso: npm run admin:create -- email@empresa.com "Nome"');
  process.exit(1);
}

const password = randomBytes(18).toString("base64url"); // 24 caracteres, ~144 bits
const conn = await connect();
await conn.migrate();
const passwordHash = await hashPassword(password);

const [existing] = await conn.db.select().from(schema.adminUsers).where(eq(schema.adminUsers.email, email)).limit(1);
if (existing) {
  await conn.db
    .update(schema.adminUsers)
    .set({ passwordHash, name, role: "admin", active: true, failedLogins: 0, lockedUntil: null, passwordChangedAt: new Date() })
    .where(eq(schema.adminUsers.id, existing.id));
  await conn.db.delete(schema.sessions).where(eq(schema.sessions.userId, existing.id));
  console.log(`Senha redefinida para ${email} (sessões anteriores encerradas).`);
} else {
  await conn.db.insert(schema.adminUsers).values({ email, name, passwordHash, role: "admin" });
  console.log(`Usuário criado: ${email}`);
}
await conn.close();

console.log("\nSenha temporária (exibida só agora):\n");
console.log("   " + password + "\n");
console.log("Entre em /painel/login e troque a senha em Painel → Senha.");

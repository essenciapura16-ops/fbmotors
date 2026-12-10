import { connect } from "./db.ts";

const conn = await connect();
console.log(`Aplicando migrações em: ${conn.label}`);
await conn.migrate();
await conn.close();
console.log("Migrações aplicadas.");

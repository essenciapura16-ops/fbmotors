/**
 * Popula o banco LOCAL de desenvolvimento com alguns veículos (sem fotos) para testar o layout.
 * Dados baseados no estoque público do site atual em 02/12/2026 – podem estar desatualizados.
 * Recusa rodar contra um banco remoto, para nunca misturar dados de teste com produção.
 */
import { connect, schema } from "./db.ts";

if (process.env.DATABASE_URL || process.env.DATABASE_URL_MIGRATIONS) {
  console.error("seed-dev só roda no banco local (sem DATABASE_URL). Abortado.");
  process.exit(1);
}

const conn = await connect();
await conn.migrate();
const existing = await conn.db.select({ id: schema.vehicles.id }).from(schema.vehicles).limit(1);
if (existing.length) {
  console.log("Banco local já tem veículos – nada a fazer.");
  await conn.close();
  process.exit(0);
}

type V = [string, "carro" | "moto", string, string, string, number, number, number, number, string, string, boolean];
const rows: V[] = [
  ["jeep-compass-longitude-2022", "carro", "Jeep", "Compass", "Longitude TD 350 4x4 Diesel Aut.", 2021, 2022, 81700, 122990, "Diesel", "Automático", true],
  ["vw-fox-connect-2021", "carro", "Volkswagen", "Fox", "Connect Flex", 2020, 2021, 82800, 64990, "Flex", "Manual", true],
  ["subaru-forester-2015", "carro", "Subaru", "Forester", "S ES 4x4 Aut.", 2014, 2015, 155000, 70990, "Gasolina", "Automático", true],
  ["ford-ka-se-plus-2019", "carro", "Ford", "Ka", "SE Plus TiVCT Flex", 2018, 2019, 137000, 44990, "Flex", "Manual", false],
  ["chevrolet-onix-2020", "carro", "Chevrolet", "Onix", "Hatch Flex Mec.", 2019, 2020, 90000, 54990, "Flex", "Manual", false],
  ["honda-cg-160-fan-2025", "moto", "Honda", "CG 160 Fan", "Flex", 2025, 2025, 15600, 22990, "Flex", "Manual", true],
  ["yamaha-mt-03-2019", "moto", "Yamaha", "MT-03", "321 ABS", 2018, 2019, 55500, 23990, "Gasolina", "Manual", false],
];

for (const [slug, type, brand, model, version, yearFab, yearModel, km, price, fuel, transmission, featured] of rows) {
  await conn.db.insert(schema.vehicles).values({
    slug, type, brand, model, version, yearFab, yearModel, km,
    priceCents: price * 100, fuel, transmission, featured, published: true,
    description: "Veículo de demonstração para o ambiente de desenvolvimento.",
    features: ["Ar-condicionado", "Direção elétrica", "Vidros elétricos"],
  });
}
await conn.close();
console.log(`${rows.length} veículos de teste inseridos no banco local.`);

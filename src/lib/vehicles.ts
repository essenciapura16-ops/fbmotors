import "server-only";
import { and, asc, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Vehicle, VehiclePhoto, VehicleType } from "@/db/schema";
import { formatPrice } from "./format";
import { thumbOf } from "./thumb";

export type VehicleWithPhotos = Vehicle & { photos: VehiclePhoto[] };
export const PAGE_SIZE = 12;

/** Escapa curingas do LIKE para que a busca do visitante seja literal. */
export const likeEscape = (s: string) => s.replace(/[\\%_]/g, (m) => "\\" + m);

async function attachPhotos(list: Vehicle[], maxPhotos: number | boolean = false): Promise<VehicleWithPhotos[]> {
  const limit = maxPhotos === true ? 1 : maxPhotos === false ? Infinity : maxPhotos;
  if (list.length === 0) return [];
  const db = await getDb();
  const photos = await db
    .select()
    .from(schema.vehiclePhotos)
    .where(inArray(schema.vehiclePhotos.vehicleId, list.map((v) => v.id)))
    .orderBy(asc(schema.vehiclePhotos.position), asc(schema.vehiclePhotos.id));
  return list.map((v) => {
    const own = photos.filter((p) => p.vehicleId === v.id);
    return { ...v, photos: own.slice(0, limit) };
  });
}

// Visitantes só enxergam veículos publicados que não foram vendidos.
/** Veículos com foto primeiro; os sem foto vão para o fim de qualquer ordenação pública. */
const withPhotoFirst = sql`exists (select 1 from ${schema.vehiclePhotos} p where p.vehicle_id = ${schema.vehicles.id}) desc`;

const publicFilter = and(eq(schema.vehicles.published, true), ne(schema.vehicles.status, "vendido"));

export async function listPublicVehicles(opts: {
  type?: VehicleType;
  q?: string;
  order?: "recentes" | "menor-preco" | "maior-preco" | "menor-km";
  page?: number;
}): Promise<{ items: VehicleWithPhotos[]; total: number; pages: number }> {
  const db = await getDb();
  const v = schema.vehicles;
  const where: SQL[] = [publicFilter!];
  if (opts.type) where.push(eq(v.type, opts.type));
  if (opts.q) {
    const term = `%${likeEscape(opts.q)}%`;
    where.push(or(ilike(v.brand, term), ilike(v.model, term), ilike(v.version, term))!);
  }
  const orderBy = [
    withPhotoFirst,
    ...(opts.order === "menor-preco"
      ? [sql`${v.priceCents} asc nulls last`]
      : opts.order === "maior-preco"
        ? [sql`${v.priceCents} desc nulls last`]
        : opts.order === "menor-km"
          ? [asc(v.km)]
          : [desc(v.featured), desc(v.createdAt)]),
  ];

  const page = Math.max(1, opts.page ?? 1);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(v)
    .where(and(...where));
  const rows = await db
    .select()
    .from(v)
    .where(and(...where))
    .orderBy(...orderBy)
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return { items: await attachPhotos(rows, 5), total: count, pages: Math.max(1, Math.ceil(count / PAGE_SIZE)) };
}

export async function listFeatured(limit = 6): Promise<VehicleWithPhotos[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.vehicles)
    .where(publicFilter)
    .orderBy(withPhotoFirst, desc(schema.vehicles.featured), desc(schema.vehicles.createdAt))
    .limit(limit);
  return attachPhotos(rows, 5);
}

/** Números reais do estoque para a página inicial (nada inventado). */
export async function stockStats(): Promise<{ total: number; cars: number; motos: number; brands: string[] }> {
  const db = await getDb();
  const rows = await db
    .select({ type: schema.vehicles.type, brand: schema.vehicles.brand })
    .from(schema.vehicles)
    .where(publicFilter);
  const brands = [...new Set(rows.map((r) => r.brand))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    total: rows.length,
    cars: rows.filter((r) => r.type === "carro").length,
    motos: rows.filter((r) => r.type === "moto").length,
    brands,
  };
}

export async function getPublicVehicle(slug: string): Promise<VehicleWithPhotos | null> {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const db = await getDb();
  const [row] = await db
    .select()
    .from(schema.vehicles)
    .where(and(eq(schema.vehicles.slug, slug), eq(schema.vehicles.published, true)))
    .limit(1);
  if (!row) return null;
  const [withPhotos] = await attachPhotos([row]);
  return withPhotos;
}

export async function listAllForSitemap(): Promise<{ slug: string; updatedAt: Date }[]> {
  const db = await getDb();
  return db
    .select({ slug: schema.vehicles.slug, updatedAt: schema.vehicles.updatedAt })
    .from(schema.vehicles)
    .where(publicFilter);
}

// ---------- painel ----------
export async function adminListVehicles(): Promise<VehicleWithPhotos[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.vehicles).orderBy(desc(schema.vehicles.updatedAt));
  return attachPhotos(rows, true);
}

export async function adminGetVehicle(id: number): Promise<VehicleWithPhotos | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  const db = await getDb();
  const [row] = await db.select().from(schema.vehicles).where(eq(schema.vehicles.id, id)).limit(1);
  if (!row) return null;
  const [withPhotos] = await attachPhotos([row]);
  return withPhotos;
}

export { formatKm, formatPrice, vehicleTitle } from "./format";

export type HeroCar = { slug: string; title: string; price: string; type: VehicleType; url: string; thumb: string };

/**
 * Carros com foto para a faixa de abertura das páginas internas.
 * Só dados leves (nome, preço e endereço da foto de capa); o navegador sorteia um e baixa
 * apenas aquela foto.
 */
export async function heroPool(type?: VehicleType): Promise<HeroCar[]> {
  const db = await getDb();
  const v = schema.vehicles;
  const rows = await db
    .select()
    .from(v)
    .where(type ? and(publicFilter, eq(v.type, type)) : publicFilter)
    .orderBy(desc(v.featured), desc(v.createdAt))
    .limit(40);
  const withCover = await attachPhotos(rows, 1);
  return withCover
    .filter((x) => x.photos.length > 0)
    .map((x) => ({
      slug: x.slug,
      title: `${x.brand} ${x.model}`,
      price: formatPrice(x.priceCents),
      type: x.type,
      url: x.photos[0].url,
      thumb: thumbOf(x.photos[0].url),
    }));
}

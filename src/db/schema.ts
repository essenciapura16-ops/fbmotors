import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(), // sempre em minúsculas
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(), // Argon2id – nunca a senha
  failedLogins: integer("failed_logins").notNull().default(0),
  lockedUntil: ts("locked_until"),
  passwordChangedAt: ts("password_changed_at").notNull().defaultNow(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    // Guardamos apenas o SHA-256 do token; o token em si só existe no cookie do navegador.
    idHash: text("id_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    csrfToken: text("csrf_token").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    expiresAt: ts("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(), // ex.: "login:ip:<hmac do IP>" – nunca o IP puro
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
});

export const VEHICLE_TYPES = ["carro", "moto"] as const;
export const VEHICLE_STATUS = ["disponivel", "reservado", "vendido"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];
export type VehicleStatus = (typeof VEHICLE_STATUS)[number];

export const vehicles = pgTable(
  "vehicles",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    type: text("type", { enum: VEHICLE_TYPES }).notNull(),
    brand: text("brand").notNull(),
    model: text("model").notNull(),
    version: text("version").notNull().default(""),
    yearFab: integer("year_fab").notNull(),
    yearModel: integer("year_model").notNull(),
    km: integer("km").notNull(),
    priceCents: integer("price_cents"), // null = "consulte"
    fuel: text("fuel").notNull().default(""),
    transmission: text("transmission").notNull().default(""),
    color: text("color").notNull().default(""),
    description: text("description").notNull().default(""),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    status: text("status", { enum: VEHICLE_STATUS }).notNull().default("disponivel"),
    published: boolean("published").notNull().default(false),
    featured: boolean("featured").notNull().default(false),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [index("vehicles_public_idx").on(t.published, t.status)],
);

export const vehiclePhotos = pgTable(
  "vehicle_photos",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    storageKey: text("storage_key").notNull(),
    position: integer("position").notNull().default(0),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("photos_vehicle_idx").on(t.vehicleId, t.position)],
);

// Trilha de auditoria das ações administrativas. Sem IP, senha ou dados pessoais.
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => adminUsers.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export type Vehicle = typeof vehicles.$inferSelect;
export type VehiclePhoto = typeof vehiclePhotos.$inferSelect;

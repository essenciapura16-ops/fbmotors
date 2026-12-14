import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const adminUsers = pgTable("admin_users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(), // sempre em minúsculas
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(), // Argon2id – nunca a senha
  role: text("role", { enum: ["admin", "vendedor"] }).notNull().default("vendedor"),
  active: boolean("active").notNull().default(true),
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

export const SOCIAL_CHANNELS = ["instagram", "facebook"] as const;
export type SocialChannel = (typeof SOCIAL_CHANNELS)[number];
// "incerto" = a Meta não confirmou o resultado: pode ter publicado. Nunca repetir sozinho.
export const SOCIAL_STATUS = ["publicando", "publicado", "falhou", "incerto", "simulado"] as const;
export type SocialStatus = (typeof SOCIAL_STATUS)[number];

/** Histórico das publicações de cada veículo nas redes sociais. */
export const socialPosts = pgTable(
  "social_posts",
  {
    id: serial("id").primaryKey(),
    vehicleId: integer("vehicle_id")
      .notNull()
      .references(() => vehicles.id, { onDelete: "cascade" }),
    channel: text("channel", { enum: SOCIAL_CHANNELS }).notNull(),
    status: text("status", { enum: SOCIAL_STATUS }).notNull(),
    caption: text("caption").notNull(),
    permalink: text("permalink"),
    error: text("error"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("social_vehicle_idx").on(t.vehicleId, t.channel),
    // o banco garante uma única publicação em andamento por veículo e rede (clique duplo, duas abas)
    uniqueIndex("social_em_andamento_idx").on(t.vehicleId, t.channel).where(sql`status = 'publicando'`),
  ],
);

// Trilha de auditoria das ações administrativas. Sem IP, senha ou dados pessoais.
export const auditLog = pgTable("audit_log", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => adminUsers.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
});

// ------------------------------------------------------------------ gestão da loja
// Tudo abaixo é INTERNO: fica em tabelas próprias para nunca sair junto com as consultas do site público.

export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    kind: text("kind", { enum: ["cliente", "fornecedor"] }).notNull(),
    name: text("name").notNull(),
    document: text("document").notNull().default(""), // CPF ou CNPJ, só dígitos
    rg: text("rg").notNull().default(""),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    birthDate: date("birth_date", { mode: "string" }),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    service: text("service").notNull().default(""), // fornecedor: o que faz (ex.: lavação)
    serviceCents: integer("service_cents"), // fornecedor: quanto cobra normalmente
    notes: text("notes").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("contacts_kind_idx").on(t.kind, t.name)],
);

export const vehicleInternal = pgTable("vehicle_internal", {
  vehicleId: integer("vehicle_id")
    .primaryKey()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  plate: text("plate").notNull().default(""),
  renavam: text("renavam").notNull().default(""),
  chassis: text("chassis").notNull().default(""),
  origin: text("origin", { enum: ["loja", "consignado"] }).notNull().default("loja"),
  entryDate: date("entry_date", { mode: "string" }),
  supplierId: integer("supplier_id").references(() => contacts.id, { onDelete: "set null" }),
  costCents: integer("cost_cents"),
  minPriceCents: integer("min_price_cents"),
  fipeCents: integer("fipe_cents"),
  plating: text("plating", { enum: ["nao_informado", "em_dia", "pendente", "em_andamento"] }).notNull().default("nao_informado"),
  platingNotes: text("plating_notes").notNull().default(""),
  checklist: jsonb("checklist").$type<Record<string, "ok" | "problema">>().notNull().default({}),
  checklistNotes: text("checklist_notes").notNull().default(""),
  notes: text("notes").notNull().default(""),
});

export const leads = pgTable(
  "leads",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    email: text("email").notNull().default(""),
    source: text("source").notNull().default(""),
    stage: text("stage", { enum: ["novo", "atendimento", "visita", "proposta", "ganho", "perdido"] }).notNull().default("novo"),
    vehicleId: integer("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
    ownerId: integer("owner_id").references(() => adminUsers.id, { onDelete: "set null" }),
    nextContact: date("next_contact", { mode: "string" }),
    notes: text("notes").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("leads_stage_idx").on(t.stage)],
);

export const appointments = pgTable(
  "appointments",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    kind: text("kind").notNull().default("visita"),
    day: date("day", { mode: "string" }).notNull(),
    time: text("time").notNull().default(""),
    contactId: integer("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    vehicleId: integer("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
    ownerId: integer("owner_id").references(() => adminUsers.id, { onDelete: "set null" }),
    done: boolean("done").notNull().default(false),
    notes: text("notes").notNull().default(""),
  },
  (t) => [index("appointments_day_idx").on(t.day)],
);

export const appraisals = pgTable("appraisals", {
  id: serial("id").primaryKey(),
  vehicle: text("vehicle").notNull(),
  plate: text("plate").notNull().default(""),
  year: text("year").notNull().default(""),
  km: integer("km"),
  ownerName: text("owner_name").notNull().default(""),
  ownerPhone: text("owner_phone").notNull().default(""),
  askingCents: integer("asking_cents"),
  fipeCents: integer("fipe_cents"),
  repairCents: integer("repair_cents"),
  offerCents: integer("offer_cents"),
  status: text("status", { enum: ["analise", "oferta", "comprado", "recusado"] }).notNull().default("analise"),
  notes: text("notes").notNull().default(""),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    // sem cascade: um veículo com venda registrada não pode ser apagado
    vehicleId: integer("vehicle_id").notNull().references(() => vehicles.id),
    clientId: integer("client_id").notNull().references(() => contacts.id),
    sellerId: integer("seller_id").references(() => adminUsers.id, { onDelete: "set null" }),
    soldOn: date("sold_on", { mode: "string" }).notNull(),
    priceCents: integer("price_cents").notNull(),
    downCents: integer("down_cents").notNull().default(0),
    tradeCents: integer("trade_cents").notNull().default(0),
    tradeVehicle: text("trade_vehicle").notNull().default(""),
    installments: integer("installments").notNull().default(1),
    method: text("method").notNull().default(""),
    notes: text("notes").notNull().default(""),
    canceledAt: ts("canceled_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("sales_date_idx").on(t.soldOn),
    uniqueIndex("sales_ativa_idx").on(t.vehicleId).where(sql`canceled_at is null`),
  ],
);

export const financeEntries = pgTable(
  "finance_entries",
  {
    id: serial("id").primaryKey(),
    kind: text("kind", { enum: ["pagar", "receber"] }).notNull(),
    description: text("description").notNull(),
    category: text("category").notNull().default(""),
    amountCents: integer("amount_cents").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    paidDate: date("paid_date", { mode: "string" }),
    method: text("method").notNull().default(""),
    contactId: integer("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    vehicleId: integer("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
    saleId: integer("sale_id").references(() => sales.id, { onDelete: "set null" }),
    chequeNumber: text("cheque_number").notNull().default(""),
    chequeBank: text("cheque_bank").notNull().default(""),
    chequeStatus: text("cheque_status").notNull().default(""),
    reconciled: boolean("reconciled").notNull().default(false),
    notes: text("notes").notNull().default(""),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("finance_due_idx").on(t.kind, t.dueDate), index("finance_vehicle_idx").on(t.vehicleId)],
);

/** Registro das notas emitidas FORA daqui (a emissão exige emissor autorizado e certificado digital). */
export const invoices = pgTable("invoices", {
  id: serial("id").primaryKey(),
  kind: text("kind", { enum: ["entrada", "saida"] }).notNull(),
  number: text("number").notNull(),
  accessKey: text("access_key").notNull().default(""),
  issuedOn: date("issued_on", { mode: "string" }).notNull(),
  amountCents: integer("amount_cents").notNull(),
  contactId: integer("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  vehicleId: integer("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
  notes: text("notes").notNull().default(""),
});

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Contact = typeof contacts.$inferSelect;
export type Sale = typeof sales.$inferSelect;
export type FinanceEntry = typeof financeEntries.$inferSelect;
export type VehicleInternal = typeof vehicleInternal.$inferSelect;
export type Vehicle = typeof vehicles.$inferSelect;
export type SocialPost = typeof socialPosts.$inferSelect;
export type VehiclePhoto = typeof vehiclePhotos.$inferSelect;

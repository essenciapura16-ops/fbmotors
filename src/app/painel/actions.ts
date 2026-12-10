"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { getDb, schema } from "@/db";
import {
  audit,
  createSession,
  csrfMatches,
  destroyOtherSessions,
  destroySession,
  getSession,
  type AdminSession,
} from "@/lib/auth";
import { log } from "@/lib/log";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import { clearLimit, hit } from "@/lib/rate-limit";
import { assertSameOrigin, clientIp, hashKey, SecurityError } from "@/lib/request";
import { deleteImage } from "@/lib/storage";
import { loginSchema, slugify, vehicleSchema } from "@/lib/validation";

export type FormState = { error?: string; ok?: string; email?: string } | undefined;

const GENERIC = "Não foi possível concluir a operação. Tente novamente.";
const LOGIN_FAIL = "E-mail ou senha incorretos, ou acesso temporariamente bloqueado.";

// Hash "falso" usado quando o e-mail não existe, para o tempo de resposta não revelar quais contas existem.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("dummy-password-for-timing-only-" + Math.random()));

/** Guarda comum de toda ação administrativa: origem, sessão, CSRF e limite de requisições. */
async function guard(formData: FormData): Promise<AdminSession> {
  await assertSameOrigin();
  const session = await getSession();
  if (!session) redirect("/painel/login");
  if (!csrfMatches(session, formData.get("csrf"))) throw new SecurityError("csrf");
  const rl = await hit(`admin:user:${session.user.id}`, 120, 60);
  if (!rl.allowed) throw new SecurityError("rate");
  return session;
}

function failure(event: string, err: unknown): FormState {
  unstable_rethrow(err); // deixa redirect()/notFound() do Next seguirem normalmente
  if (err instanceof SecurityError) {
    log.warn("security.blocked", { event, reason: err.reason });
    return { error: err.reason === "rate" ? "Muitas requisições. Aguarde um minuto." : "Requisição inválida. Recarregue a página." };
  }
  log.error(event, { err });
  return { error: GENERIC };
}

// ------------------------------------------------------------------ login
export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = await loginInner(formData);
  if (r?.error) return { ...r, email: String(formData.get("email") ?? "").slice(0, 254) };
  return r;
}

async function loginInner(formData: FormData): Promise<FormState> {
  try {
    await assertSameOrigin();

    // Honeypot: campo invisível que só robôs preenchem.
    if (String(formData.get("website") ?? "") !== "") return { error: LOGIN_FAIL };

    const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
    if (!parsed.success) return { error: LOGIN_FAIL };
    const { email, password } = parsed.data;

    const ipKey = `login:ip:${hashKey(await clientIp())}`;
    const accKey = `login:acc:${hashKey(email)}`;
    const [ipRl, accRl] = await Promise.all([hit(ipKey, 10, 15 * 60), hit(accKey, 8, 15 * 60)]);
    if (!ipRl.allowed || !accRl.allowed) {
      log.warn("auth.rate_limited", { scope: !ipRl.allowed ? "ip" : "account" });
      return { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." };
    }

    const db = await getDb();
    const [user] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.email, email)).limit(1);

    if (!user) {
      await verifyPassword(await getDummyHash(), password);
      log.warn("auth.failed", { reason: "unknown_user" });
      return { error: LOGIN_FAIL };
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      log.warn("auth.failed", { reason: "locked", userId: user.id });
      return { error: LOGIN_FAIL };
    }

    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      const fails = user.failedLogins + 1;
      // Bloqueio progressivo a partir da 5ª falha: 15 min, 30 min, 1 h … até 24 h.
      const lockMinutes = fails >= 5 ? Math.min(15 * 2 ** (fails - 5), 24 * 60) : 0;
      await db
        .update(schema.adminUsers)
        .set({
          failedLogins: fails,
          lockedUntil: lockMinutes ? new Date(Date.now() + lockMinutes * 60_000) : null,
        })
        .where(eq(schema.adminUsers.id, user.id));
      log.warn("auth.failed", { reason: "bad_password", userId: user.id, fails });
      await audit(user.id, "login_falhou");
      return { error: LOGIN_FAIL };
    }

    await db
      .update(schema.adminUsers)
      .set({ failedLogins: 0, lockedUntil: null })
      .where(eq(schema.adminUsers.id, user.id));
    await clearLimit(accKey);
    await createSession(user.id); // novo token a cada login (evita fixação de sessão)
    await audit(user.id, "login");
    log.info("auth.login", { userId: user.id });
  } catch (err) {
    return failure("auth.error", err);
  }
  redirect("/painel");
}

export async function logoutAction(formData: FormData): Promise<void> {
  try {
    await assertSameOrigin();
    const session = await getSession();
    if (session && csrfMatches(session, formData.get("csrf"))) {
      await audit(session.user.id, "logout");
      await destroySession();
    }
  } catch (err) {
    log.warn("auth.logout_error", { err });
  }
  redirect("/painel/login");
}

// ------------------------------------------------------------------ veículos
export async function saveVehicleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  let targetId: number;
  try {
    const session = await guard(formData);
    const idRaw = String(formData.get("id") ?? "");
    const id = idRaw ? Number(idRaw) : null;
    if (id !== null && (!Number.isSafeInteger(id) || id <= 0)) return { error: GENERIC };

    const parsed = vehicleSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) {
      const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
      return { error: `Confira os campos: ${fields.map((f) => LABELS[f] ?? f).join(", ")}.` };
    }
    const d = parsed.data;
    const db = await getDb();
    const values = {
      type: d.type,
      brand: d.brand,
      model: d.model,
      version: d.version,
      yearFab: d.yearFab,
      yearModel: d.yearModel,
      km: d.km,
      priceCents: d.price,
      fuel: d.fuel,
      transmission: d.transmission,
      color: d.color,
      description: d.description,
      features: d.features,
      status: d.status,
      published: d.published,
      featured: d.featured,
      updatedAt: new Date(),
    };

    const baseSlug = slugify(`${d.brand} ${d.model} ${d.version} ${d.yearModel}`) || "veiculo";
    if (id) {
      const res = await db
        .update(schema.vehicles)
        // O endereço (slug) não muda na edição: links já divulgados continuam funcionando.
        .set(values)
        .where(eq(schema.vehicles.id, id))
        .returning({ id: schema.vehicles.id });
      if (res.length === 0) return { error: "Veículo não encontrado." };
      targetId = id;
      await audit(session.user.id, "veiculo_editado", `#${id}`);
    } else {
      const [row] = await db
        .insert(schema.vehicles)
        .values({ ...values, slug: await uniqueSlug(baseSlug) })
        .returning({ id: schema.vehicles.id });
      targetId = row.id;
      await audit(session.user.id, "veiculo_criado", `#${row.id}`);
    }
    revalidatePath("/", "layout");
  } catch (err) {
    return failure("vehicle.save_error", err);
  }
  redirect(`/painel/veiculos/${targetId}?salvo=1`);
}

const LABELS: Record<string, string> = {
  type: "tipo",
  brand: "marca",
  model: "modelo",
  version: "versão",
  yearFab: "ano de fabricação",
  yearModel: "ano do modelo",
  km: "quilometragem",
  price: "preço",
  fuel: "combustível",
  transmission: "câmbio",
  color: "cor",
  description: "descrição",
  features: "opcionais",
  status: "situação",
};

async function uniqueSlug(base: string, exceptId?: number): Promise<string> {
  const db = await getDb();
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const cond = exceptId
      ? and(eq(schema.vehicles.slug, candidate), ne(schema.vehicles.id, exceptId))
      : eq(schema.vehicles.slug, candidate);
    const [exists] = await db.select({ id: schema.vehicles.id }).from(schema.vehicles).where(cond).limit(1);
    if (!exists) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function deleteVehicleAction(formData: FormData): Promise<void> {
  try {
    const session = await guard(formData);
    const id = Number(formData.get("id"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    const db = await getDb();
    const photos = await db.select().from(schema.vehiclePhotos).where(eq(schema.vehiclePhotos.vehicleId, id));
    await db.delete(schema.vehicles).where(eq(schema.vehicles.id, id));
    await Promise.all(photos.map((p) => deleteImage(p.storageKey).catch(() => undefined)));
    await audit(session.user.id, "veiculo_excluido", `#${id}`);
    revalidatePath("/", "layout");
  } catch (err) {
    failure("vehicle.delete_error", err);
    return;
  }
  redirect("/painel?excluido=1");
}

export async function deletePhotoAction(formData: FormData): Promise<void> {
  try {
    const session = await guard(formData);
    const id = Number(formData.get("photoId"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    const db = await getDb();
    const [photo] = await db.delete(schema.vehiclePhotos).where(eq(schema.vehiclePhotos.id, id)).returning();
    if (photo) {
      await deleteImage(photo.storageKey).catch(() => undefined);
      await audit(session.user.id, "foto_excluida", `#${photo.vehicleId}`);
      revalidatePath("/", "layout");
    }
  } catch (err) {
    failure("photo.delete_error", err);
  }
}

/** Torna a foto a capa (posição 0) e empurra as demais. */
export async function coverPhotoAction(formData: FormData): Promise<void> {
  try {
    await guard(formData);
    const id = Number(formData.get("photoId"));
    if (!Number.isSafeInteger(id) || id <= 0) return;
    const db = await getDb();
    const [photo] = await db.select().from(schema.vehiclePhotos).where(eq(schema.vehiclePhotos.id, id)).limit(1);
    if (!photo) return;
    await db
      .update(schema.vehiclePhotos)
      .set({ position: sql`${schema.vehiclePhotos.position} + 1` })
      .where(eq(schema.vehiclePhotos.vehicleId, photo.vehicleId));
    await db.update(schema.vehiclePhotos).set({ position: 0 }).where(eq(schema.vehiclePhotos.id, id));
    revalidatePath("/", "layout");
  } catch (err) {
    failure("photo.cover_error", err);
  }
}

// ------------------------------------------------------------------ senha
export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const session = await guard(formData);
    const current = String(formData.get("current") ?? "");
    const next = String(formData.get("next") ?? "");
    const confirm = String(formData.get("confirm") ?? "");
    if (next !== confirm) return { error: "A confirmação não confere com a nova senha." };
    const problem = passwordProblem(next, session.user.email);
    if (problem) return { error: problem };

    const db = await getDb();
    const [user] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.id, session.user.id)).limit(1);
    if (!user || !(await verifyPassword(user.passwordHash, current))) {
      await audit(session.user.id, "troca_senha_falhou");
      return { error: "Senha atual incorreta." };
    }
    await db
      .update(schema.adminUsers)
      .set({ passwordHash: await hashPassword(next), passwordChangedAt: new Date() })
      .where(eq(schema.adminUsers.id, user.id));
    // Encerra todas as sessões (inclusive em outros aparelhos) e abre uma nova.
    await destroyOtherSessions(user.id);
    await createSession(user.id);
    await audit(user.id, "senha_alterada");
    return { ok: "Senha alterada. Outras sessões foram encerradas." };
  } catch (err) {
    return failure("auth.change_password_error", err);
  }
}

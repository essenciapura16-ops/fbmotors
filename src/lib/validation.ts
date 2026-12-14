import { z } from "zod";
import { VEHICLE_STATUS, VEHICLE_TYPES } from "@/db/schema";
import { ageFrom, isValidCpf, isValidMobile, onlyDigits } from "./br";

/**
 * Esquemas de validação do BACKEND. O frontend repete as regras básicas via atributos
 * HTML (required, maxLength, min, max, pattern), mas a fonte da verdade é aqui.
 */
const year = new Date().getFullYear();

// Remove caracteres de controle (exceto quebra de linha/tab) e espaços nas pontas.
export const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "").trim();
const text = (max: number) => z.string().transform(clean).pipe(z.string().max(max));
const requiredText = (max: number) => z.string().transform(clean).pipe(z.string().min(1).max(max));

export const vehicleSchema = z
  .object({
    type: z.enum(VEHICLE_TYPES),
    brand: requiredText(40),
    model: requiredText(60),
    version: text(80),
    yearFab: z.coerce.number().int().min(1950).max(year + 1),
    yearModel: z.coerce.number().int().min(1950).max(year + 2),
    km: z.coerce.number().int().min(0).max(2_000_000),
    price: z
      .string()
      .transform(clean)
      .refine((v) => v === "" || /^\d{1,9}([.,]\d{1,2})?$/.test(v.replace(/\./g, "").replace(/^R\$\s?/, "")), "preço")
      .transform((v) => {
        if (!v) return null;
        const n = Number(v.replace(/^R\$\s?/, "").replace(/\./g, "").replace(",", "."));
        return Math.round(n * 100);
      })
      .refine((v) => v === null || (v > 0 && v < 100_000_000_00), "preço"),
    fuel: text(30),
    transmission: text(30),
    color: text(30),
    description: text(3000),
    features: z
      .string()
      .transform((v) =>
        v
          .split(/\r?\n/)
          .map(clean)
          .filter(Boolean)
          .map((f) => f.slice(0, 60)),
      )
      .pipe(z.array(z.string()).max(40)),
    status: z.enum(VEHICLE_STATUS),
    published: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
    featured: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  })
  .refine((v) => v.yearModel >= v.yearFab && v.yearModel <= v.yearFab + 1, {
    message: "ano",
    path: ["yearModel"],
  });

/** Formulário de simulação de financiamento (mesmos campos do site atual). */
export const PARCELAS = ["12", "24", "36", "48", "60"] as const;
export const financingSchema = z.object({
  nome: z
    .string()
    .transform(clean)
    .pipe(z.string().min(3, "Informe seu nome completo.").max(80).regex(/^[\p{L}][\p{L} .'-]+$/u, "Use apenas letras.")),
  celular: z.string().transform((s) => onlyDigits(s)).refine(isValidMobile, "Celular inválido."),
  cpf: z.string().transform((s) => onlyDigits(s)).refine(isValidCpf, "CPF inválido."),
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido.").max(254)),
  nascimento: z.string().refine((s) => {
    const a = ageFrom(s);
    return a !== null && a >= 18 && a <= 100;
  }, "É preciso ter 18 anos ou mais."),
  entrada: z
    .string()
    .transform((s) => Number(onlyDigits(s) || "0"))
    .pipe(z.number().int().min(0).max(50_000_000)),
  parcelas: z.enum(PARCELAS),
  veiculo: z.string().transform((s) => clean(s).slice(0, 120)).optional().catch(undefined),
  aceite: z.literal("on", { error: "É preciso concordar para enviar." }),
});
export type FinancingData = z.infer<typeof financingSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  password: z.string().min(1).max(256),
});

/** Parâmetros de busca do estoque público. Valores fora do esperado são ignorados. */
export const catalogQuerySchema = z.object({
  tipo: z.enum(VEHICLE_TYPES).optional().catch(undefined),
  q: z
    .string()
    .transform((s) => clean(s).slice(0, 60))
    .optional()
    .catch(undefined),
  ordem: z.enum(["recentes", "menor-preco", "maior-preco", "menor-km"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
});

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

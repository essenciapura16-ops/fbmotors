import { site } from "@/config/site";
import { formatKm, formatPrice, vehicleTitle, yearLabel } from "./format";

/** Limites da legenda no Instagram. Código puro: usado no servidor e na prévia do painel. */
export const CAPTION_MAX = 2200;
const HASHTAGS_MAX = 30;
const MENTIONS_MAX = 20;

export function captionProblem(text: string): string | null {
  if (!text.trim()) return "Escreva a legenda.";
  if (text.length > CAPTION_MAX) return `A legenda passou de ${CAPTION_MAX} caracteres.`;
  if ((text.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > HASHTAGS_MAX) return `Use no máximo ${HASHTAGS_MAX} hashtags.`;
  if ((text.match(/@[\w.]+/g) ?? []).length > MENTIONS_MAX) return `Use no máximo ${MENTIONS_MAX} marcações (@).`;
  return null;
}

const tag = (s: string) => {
  const t = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return /[a-z]/.test(t) ? `#${t}` : "";
};

type CaptionVehicle = {
  type: "carro" | "moto"; brand: string; model: string; version: string; yearFab: number; yearModel: number;
  km: number; priceCents: number | null; fuel: string; transmission: string; color: string; features: string[];
};

/** Legenda sugerida, só com dados do cadastro. A equipe edita antes de publicar. */
export function defaultCaption(v: CaptionVehicle): string {
  const details = [
    `📅 ${yearLabel(v)}`,
    `🛣️ ${formatKm(v.km)}`,
    v.transmission && `⚙️ ${v.transmission}`,
    v.fuel && `⛽ ${v.fuel}`,
    v.color && `🎨 ${v.color}`,
  ].filter(Boolean);
  const tags = [tag(site.name), tag(v.brand), tag(v.brand + v.model), v.type === "moto" ? "#motosseminovas" : "#seminovos", "#florianopolis", "#ingleses"];
  return [
    `${v.type === "moto" ? "🏍️" : "🚗"} ${vehicleTitle(v)}`,
    details.join("\n"),
    v.features.length ? `✅ ${v.features.slice(0, 8).join(" • ")}` : "",
    v.priceCents === null ? "💰 Consulte o valor" : `💰 ${formatPrice(v.priceCents)}`,
    `📲 WhatsApp: ${site.whatsapp.display}\n📍 ${site.address.street}, ${site.address.district}, ${site.address.city}/${site.address.state}`,
    [...new Set(tags.filter(Boolean))].join(" "),
  ].filter(Boolean).join("\n\n").slice(0, CAPTION_MAX);
}

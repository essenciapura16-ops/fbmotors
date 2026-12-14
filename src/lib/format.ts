/** Formatação pura – segura para usar em componentes do navegador. */
export function formatPrice(cents: number | null): string {
  if (cents === null) return "Consulte";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export function formatKm(km: number): string {
  return km.toLocaleString("pt-BR") + " km";
}

/** "2021/2022", ou só "2022" quando fabricação = modelo. */
export function yearLabel(v: { yearFab: number; yearModel: number }): string {
  return v.yearFab === v.yearModel ? String(v.yearModel) : `${v.yearFab}/${v.yearModel}`;
}

export function vehicleTitle(v: { brand: string; model: string; version: string }): string {
  return [v.brand, v.model, v.version].filter(Boolean).join(" ");
}

/** Valor exato, com centavos: "R$ 1.234,50". */
export function formatMoney(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** "2026-12-14" -> "14/12/2026". Datas sem hora ficam como texto para não mudar de dia com o fuso. */
export function formatDate(iso: string | null | undefined): string {
  return iso ? iso.split("-").reverse().join("/") : "—";
}

export function todayISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Soma meses mantendo o dia; 31/01 + 1 mês = 28/02 (e não março). */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

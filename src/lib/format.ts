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

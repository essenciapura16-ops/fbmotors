/** Envio de fotos pelo navegador: usado no cadastro do veículo e na tela de fotos. */
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_PHOTOS = 30; // o servidor aplica o mesmo limite
const MAX_SIDE = 2000;

/** Reduz a foto antes do envio (fotos de celular costumam passar de 4 MB). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 3.5 * 1024 * 1024) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("canvas"))), "image/jpeg", 0.88),
  );
}

/** Envia uma por vez, na ordem; devolve quantas entraram e o que deu errado. */
export async function uploadPhotos(files: File[], vehicleId: number, csrf: string, onProgress: (text: string) => void) {
  let ok = 0;
  const errors: string[] = [];
  for (const [i, file] of files.entries()) {
    onProgress(`Enviando foto ${i + 1} de ${files.length}…`);
    if (!PHOTO_TYPES.includes(file.type)) {
      errors.push(`${file.name}: formato não suportado`);
      continue;
    }
    try {
      const body = new FormData();
      body.set("vehicleId", String(vehicleId));
      body.set("file", await shrink(file), "foto");
      const res = await fetch("/api/admin/photos", { method: "POST", body, headers: { "x-csrf-token": csrf }, credentials: "same-origin" });
      if (res.ok) ok++;
      else errors.push(`${file.name}: ${((await res.json().catch(() => ({}))) as { error?: string }).error ?? "erro"}`);
    } catch {
      errors.push(`${file.name}: não foi possível processar`);
    }
  }
  return { ok, errors };
}

import "server-only";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // abaixo do limite de 4,5 MB das funções da Vercel
const MAX_PIXELS = 40_000_000; // proteção contra "decompression bomb"

/** Confere a assinatura real do arquivo (magic bytes) – não confia na extensão nem no Content-Type. */
function sniff(buf: Buffer): "jpeg" | "png" | "webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

/**
 * Valida e RECODIFICA a imagem: o arquivo salvo é sempre um WebP novo gerado pelo servidor.
 * Isso descarta qualquer conteúdo embutido e remove metadados EXIF (incluindo GPS).
 */
export async function processVehicleImage(
  input: Buffer,
): Promise<{ data: Buffer; thumb: Buffer; width: number; height: number }> {
  if (input.length === 0 || input.length > MAX_UPLOAD_BYTES) throw new Error("tamanho");
  if (!sniff(input)) throw new Error("formato");

  const base = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: "error" }).rotate(); // aplica a orientação do EXIF antes de descartá-lo
  const { data, info } = await base
    .clone()
    .resize({ width: 1600, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
  // miniatura para os cards (~30 KB em vez de ~135 KB)
  const thumb = await base
    .clone()
    .resize({ width: 640, height: 480, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();

  return { data, thumb, width: info.width, height: info.height };
}

/**
 * Foto para Instagram/Facebook: JPEG 1440x1080 (4:3). Todas saem no mesmo formato porque o
 * carrossel corta as demais pela primeira. O carro nunca é cortado: se a proporção for outra
 * (ex.: foto em pé), a sobra é preenchida com a própria foto desfocada.
 */
export async function socialJpeg(input: Buffer): Promise<Buffer> {
  const size = { width: 1440, height: 1080 };
  const opts = { limitInputPixels: MAX_PIXELS };
  const front = await sharp(input, opts).resize({ ...size, fit: "inside" }).toBuffer();
  return sharp(input, opts)
    .resize({ ...size, fit: "cover" })
    .blur(30)
    .modulate({ brightness: 0.8 })
    .composite([{ input: front, gravity: "centre" }])
    .toColourspace("srgb")
    .jpeg({ quality: 88 })
    .toBuffer();
}

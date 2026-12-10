/** Miniatura de uma foto (mesmo nome com sufixo "-t"). Função pura: usada no servidor e no navegador. */
export function thumbOf(url: string): string {
  return url.replace(/(-t)?\.webp$/, "-t.webp");
}

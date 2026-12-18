// Utilidades de imagem: carregar, recortar bordas transparentes e medir brilho.

export type Desenhavel = HTMLImageElement | HTMLCanvasElement | ImageBitmap;

export function carregarImagem(src: Blob | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = typeof src === "string" ? src : URL.createObjectURL(src);
    img.onload = () => {
      if (typeof src !== "string") URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = reject;
    img.src = url;
  });
}

const dims = (d: Desenhavel) =>
  d instanceof HTMLImageElement ? { w: d.naturalWidth, h: d.naturalHeight } : { w: d.width, h: d.height };

/**
 * Reduz imagens enormes e corta as bordas transparentes (PNG sem fundo),
 * para que o produto ocupe o espaço certo na arte.
 */
export function prepararProduto(img: Desenhavel, maxLado = 1400): HTMLCanvasElement {
  const { w, h } = dims(img);
  const k = Math.min(1, maxLado / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * k));
  const ch = Math.max(1, Math.round(h * k));
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, cw, ch);

  const data = ctx.getImageData(0, 0, cw, ch).data;
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (data[(y * cw + x) * 4 + 3] > 12) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return c; // totalmente transparente: devolve como está
  if (x0 === 0 && y0 === 0 && x1 === cw - 1 && y1 === ch - 1) return c; // nada a cortar

  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/** Diz se a imagem tem transparência (para decidir se desenha sombra/recorte). */
export function temTransparencia(img: Desenhavel): boolean {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 64, 64);
  const d = ctx.getImageData(0, 0, 64, 64).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 200) return true;
  return false;
}

/** Brilho médio 0..1 de uma região (para escolher texto/logo claro ou escuro). */
export function brilhoMedio(img: Desenhavel): number {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 18;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, 32, 18);
  const d = ctx.getImageData(0, 0, 32, 18).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
  return s / (d.length / 4);
}

export { dims };

/**
 * Prepara uma foto para a TV: aplica a rotação do celular (EXIF) nos pixels,
 * reduz para caber em 1920x1080 e salva em JPEG leve.
 * TVs antigas ignoram a rotação do EXIF e mostram a foto deitada; assim isso não acontece.
 */
export async function otimizarImagem(arq: Blob, maxW = 1920, maxH = 1080): Promise<Blob> {
  let fonte: Desenhavel;
  try {
    fonte = await createImageBitmap(arq, { imageOrientation: "from-image" });
  } catch {
    fonte = await carregarImagem(arq); // <img> já respeita a rotação em navegadores atuais
  }
  const { w, h } = dims(fonte);
  const k = Math.min(1, maxW / w, maxH / h);
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fonte, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b ?? arq), "image/jpeg", 0.9));
}

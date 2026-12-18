// Motor de artes promocionais: desenha a arte 1920x1080 num <canvas>.
import { type Cores, type Fundo, H, W } from "./backgrounds";
import { type Desenhavel, dims, temTransparencia } from "./image";

export { W, H };

export const F_PRECO = "Anton";
export const F_TEXTO = "Montserrat";

export interface DadosArte {
  nome: string;
  preco: number; // centavos
  precoAnterior: number | null;
  unidade: string;
  etiqueta: string;
  produto: Desenhavel | null; // já recortado por prepararProduto()
  fundo: Fundo;
  layout: number;
  escala: number;
  logoBranca: Desenhavel | null;
  logoPreta: Desenhavel | null;
}

type Caixa = { x: number; y: number; w: number; h: number };

export const LAYOUTS = [
  "Produto à esquerda",
  "Produto à direita",
  "Central",
  "Preço gigante",
  "Faixa diagonal",
  "Etiqueta de gôndola",
];

/** Garante que as fontes estão carregadas antes de desenhar. */
export async function carregarFontes() {
  await Promise.all([
    document.fonts.load(`400 100px ${F_PRECO}`),
    document.fonts.load(`900 100px ${F_TEXTO}`),
    document.fonts.load(`800 100px ${F_TEXTO}`),
  ]);
}

// ============ formatação ============
export function formatarPreco(centavos: number) {
  const reais = Math.floor(centavos / 100);
  const cent = String(centavos % 100).padStart(2, "0");
  const inteiro = reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return { inteiro, centavos: cent, texto: `R$ ${inteiro},${cent}` };
}

// ============ primitivas ============
export function sombra(ctx: CanvasRenderingContext2D, blur = 24, y = 10, a = 0.35) {
  ctx.shadowColor = `rgba(0,0,0,${a})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = y;
  ctx.shadowOffsetX = 0;
}
export function semSombra(ctx: CanvasRenderingContext2D) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function estrela(ctx: CanvasRenderingContext2D, cx: number, cy: number, rExt: number, rInt: number, pontas: number) {
  ctx.beginPath();
  for (let i = 0; i < pontas * 2; i++) {
    const r = i % 2 ? rInt : rExt;
    const a = (i / (pontas * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** Quebra o texto em linhas e reduz a fonte até caber na caixa. */
export function textoAjustado(
  ctx: CanvasRenderingContext2D,
  texto: string,
  c: Caixa,
  o: { cor: string; max?: number; min?: number; linhas?: number; alinhar?: CanvasTextAlign; peso?: number; sombra?: boolean; vAlinhar?: "topo" | "meio" | "base"; fonte?: string; maiusculas?: boolean },
) {
  const palavras = (o.maiusculas === false ? texto.trim() : texto.trim().toUpperCase()).split(/\s+/).filter(Boolean);
  if (!palavras.length) return;
  const maxLinhas = o.linhas ?? 3;
  const peso = o.peso ?? 900;
  const alt = 1.02; // altura de linha
  let tam = o.max ?? 140;
  const min = o.min ?? 36;
  let linhas: string[] = [];

  for (; tam >= min; tam -= 3) {
    ctx.font = `${peso} ${tam}px ${o.fonte ?? F_TEXTO}`;
    linhas = [];
    let atual = "";
    let cabe = true;
    for (const p of palavras) {
      const teste = atual ? atual + " " + p : p;
      if (ctx.measureText(teste).width <= c.w) atual = teste;
      else {
        if (ctx.measureText(p).width > c.w) cabe = false;
        if (atual) linhas.push(atual);
        atual = p;
      }
    }
    if (atual) linhas.push(atual);
    if (cabe && linhas.length <= maxLinhas && linhas.length * tam * alt <= c.h) break;
  }

  ctx.save();
  ctx.font = `${peso} ${tam}px ${o.fonte ?? F_TEXTO}`;
  ctx.fillStyle = o.cor;
  ctx.textAlign = o.alinhar ?? "center";
  ctx.textBaseline = "middle";
  if (o.sombra) sombra(ctx, 18, 6, 0.4);
  const total = linhas.length * tam * alt;
  const va = o.vAlinhar ?? "meio";
  let y0 = va === "topo" ? c.y : va === "base" ? c.y + c.h - total : c.y + (c.h - total) / 2;
  y0 += (tam * alt) / 2;
  const x = ctx.textAlign === "left" ? c.x : ctx.textAlign === "right" ? c.x + c.w : c.x + c.w / 2;
  linhas.forEach((l, i) => ctx.fillText(l, x, y0 + i * tam * alt));
  ctx.restore();
}

/** Preço no estilo de supermercado: R$ pequeno, reais gigante, centavos em cima. */
export function preco(
  ctx: CanvasRenderingContext2D,
  centavos: number,
  unidade: string,
  c: Caixa,
  o: { cor: string; alinhar?: "esquerda" | "centro"; contorno?: string; sombra?: boolean },
) {
  const { inteiro, centavos: cent } = formatarPreco(centavos);
  const medir = (S: number) => {
    ctx.font = `900 ${S * 0.26}px ${F_TEXTO}`;
    const wRS = ctx.measureText("R$").width;
    ctx.font = `400 ${S}px ${F_PRECO}`;
    const mInt = ctx.measureText(inteiro);
    const asc = ctx.measureText("0").actualBoundingBoxAscent;
    ctx.font = `400 ${S * 0.5}px ${F_PRECO}`;
    const wCent = ctx.measureText("," + cent).width;
    const ascCent = ctx.measureText("0").actualBoundingBoxAscent;
    ctx.font = `800 ${S * 0.17}px ${F_TEXTO}`;
    const wUni = unidade ? ctx.measureText("/" + unidade).width : 0;
    const gap1 = S * 0.05;
    const gap2 = S * 0.03;
    const w = wRS + gap1 + mInt.width + gap2 + Math.max(wCent, wUni);
    return { w, h: asc, wRS, wInt: mInt.width, asc, ascCent, gap1, gap2 };
  };
  const base = medir(100);
  const S = 100 * Math.min(c.w / base.w, c.h / base.h);
  const m = medir(S);

  const x0 = o.alinhar === "esquerda" ? c.x : c.x + (c.w - m.w) / 2;
  const baseY = c.y + (c.h + m.h) / 2;
  const topo = baseY - m.asc;

  ctx.save();
  ctx.fillStyle = o.cor;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  if (o.sombra) sombra(ctx, 20, 8, 0.45);
  if (o.contorno) {
    ctx.strokeStyle = o.contorno;
    ctx.lineJoin = "round";
  }
  const escrever = (t: string, x: number, y: number, lw: number) => {
    if (o.contorno) {
      ctx.lineWidth = lw;
      ctx.strokeText(t, x, y);
    }
    ctx.fillText(t, x, y);
  };

  // R$
  ctx.font = `900 ${S * 0.26}px ${F_TEXTO}`;
  const ascRS = ctx.measureText("R").actualBoundingBoxAscent;
  escrever("R$", x0, topo + ascRS + S * 0.04, S * 0.05);
  // reais
  const xInt = x0 + m.wRS + m.gap1;
  ctx.font = `400 ${S}px ${F_PRECO}`;
  escrever(inteiro, xInt, baseY, S * 0.08);
  // centavos
  const xCent = xInt + m.wInt + m.gap2;
  ctx.font = `400 ${S * 0.5}px ${F_PRECO}`;
  escrever("," + cent, xCent, topo + m.ascCent, S * 0.05);
  // unidade
  if (unidade) {
    ctx.font = `800 ${S * 0.17}px ${F_TEXTO}`;
    escrever("/" + unidade, xCent + S * 0.02, baseY - S * 0.02, S * 0.03);
  }
  ctx.restore();
}

export function precoAntigo(ctx: CanvasRenderingContext2D, centavos: number, x: number, y: number, tam: number, cor: string, alinhar: CanvasTextAlign = "center") {
  const t = `DE ${formatarPreco(centavos).texto}`;
  ctx.save();
  ctx.font = `800 ${tam}px ${F_TEXTO}`;
  ctx.fillStyle = cor;
  ctx.textAlign = alinhar;
  ctx.textBaseline = "middle";
  ctx.fillText(t, x, y);
  const w = ctx.measureText(t).width;
  const xi = alinhar === "left" ? x : alinhar === "right" ? x - w : x - w / 2;
  const xDe = ctx.measureText("DE ").width;
  ctx.strokeStyle = cor;
  ctx.lineWidth = Math.max(3, tam * 0.09);
  ctx.beginPath();
  ctx.moveTo(xi + xDe - tam * 0.1, y + tam * 0.05);
  ctx.lineTo(xi + w + tam * 0.1, y - tam * 0.05);
  ctx.stroke();
  ctx.restore();
}

function etiqueta(ctx: CanvasRenderingContext2D, texto: string, cx: number, cy: number, angulo: number, cores: Cores, larguraMax = 620) {
  if (!texto) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angulo * Math.PI) / 180);
  let tam = 78;
  ctx.font = `900 ${tam}px ${F_TEXTO}`;
  while (ctx.measureText(texto).width > larguraMax - 80 && tam > 30) {
    tam -= 2;
    ctx.font = `900 ${tam}px ${F_TEXTO}`;
  }
  const w = ctx.measureText(texto).width + tam * 1.0;
  const h = tam * 1.45;
  sombra(ctx, 22, 10, 0.35);
  ctx.fillStyle = cores.etiqueta;
  rr(ctx, -w / 2, -h / 2, w, h, h * 0.22);
  ctx.fill();
  semSombra(ctx);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 5;
  rr(ctx, -w / 2 + 9, -h / 2 + 9, w - 18, h - 18, h * 0.16);
  ctx.stroke();
  ctx.fillStyle = cores.etiquetaTexto;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, 0, tam * 0.04);
  ctx.restore();
}

export function brilho(ctx: CanvasRenderingContext2D, c: Caixa, forca = 0.35) {
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const r = Math.max(c.w, c.h) * 0.62;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, `rgba(255,255,255,${forca})`);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/** Desenha o produto cabendo na caixa (tamanho automático × escala do admin). */
export function produto(ctx: CanvasRenderingContext2D, img: Desenhavel | null, c: Caixa, escala: number) {
  if (!img) {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.setLineDash([18, 14]);
    ctx.lineWidth = 5;
    const m = Math.min(40, c.w * 0.06);
    rr(ctx, c.x + m, c.y + m, c.w - m * 2, c.h - m * 2, m * 0.75);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = `800 ${Math.max(16, Math.min(48, c.w * 0.07))}px ${F_TEXTO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("IMAGEM DO PRODUTO", c.x + c.w / 2, c.y + c.h / 2);
    ctx.restore();
    return;
  }
  const { w, h } = dims(img);
  const k = Math.min(c.w / w, c.h / h) * escala;
  const dw = w * k;
  const dh = h * k;
  const x = c.x + (c.w - dw) / 2;
  const y = c.y + (c.h - dh) / 2;
  ctx.save();
  if (temTransparencia(img)) {
    // sombra no "chão"
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "rgba(0,0,0,0.38)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.translate(x + dw / 2, y + dh - dh * 0.01);
    ctx.scale(dw * 0.48, Math.max(18, dh * 0.06));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    sombra(ctx, 40, 18, 0.3);
    ctx.drawImage(img, x, y, dw, dh);
  } else {
    // foto com fundo: moldura branca arredondada
    const p = 18;
    sombra(ctx, 40, 16, 0.35);
    ctx.fillStyle = "#fff";
    rr(ctx, x - p, y - p, dw + p * 2, dh + p * 2, 28);
    ctx.fill();
    semSombra(ctx);
    ctx.save();
    rr(ctx, x, y, dw, dh, 16);
    ctx.clip();
    ctx.drawImage(img, x, y, dw, dh);
    ctx.restore();
  }
  ctx.restore();
}

function logo(ctx: CanvasRenderingContext2D, d: DadosArte, c: Caixa, fundoEscuro: boolean) {
  const img = fundoEscuro ? d.logoBranca ?? d.logoPreta : d.logoPreta ?? d.logoBranca;
  if (!img) return;
  const { w, h } = dims(img);
  const k = Math.min(c.w / w, c.h / h);
  ctx.save();
  sombra(ctx, 12, 4, 0.2);
  ctx.drawImage(img, c.x, c.y + (c.h - h * k) / 2, w * k, h * k);
  ctx.restore();
}

// ============ layouts ============
type Layout = (ctx: CanvasRenderingContext2D, d: DadosArte) => void;

const layouts: Layout[] = [
  // 0 — Produto à esquerda, preço em caixa à direita
  (ctx, d) => {
    const cr = d.fundo.cores;
    const pc = { x: 90, y: 170, w: 900, h: 840 };
    if (cr.escuro) brilho(ctx, pc);
    produto(ctx, d.produto, pc, d.escala);
    logo(ctx, d, { x: 60, y: 40, w: 320, h: 120 }, cr.escuro);
    etiqueta(ctx, d.etiqueta, 1450, 150, -4, cr);
    textoAjustado(ctx, d.nome, { x: 1060, y: 240, w: 780, h: 330 }, { cor: cr.texto, max: 120, sombra: cr.escuro });
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, 1450, 612, 52, cr.texto);
    ctx.save();
    sombra(ctx, 30, 14, 0.35);
    ctx.fillStyle = cr.destaque;
    rr(ctx, 1070, 660, 760, 340, 44);
    ctx.fill();
    ctx.restore();
    preco(ctx, d.preco, d.unidade, { x: 1110, y: 690, w: 680, h: 280 }, { cor: cr.destaqueTexto });
  },
  // 1 — Produto à direita, preço em caixa inclinada à esquerda
  (ctx, d) => {
    const cr = d.fundo.cores;
    const pc = { x: 920, y: 110, w: 920, h: 900 };
    if (cr.escuro) brilho(ctx, pc);
    produto(ctx, d.produto, pc, d.escala);
    logo(ctx, d, { x: 80, y: 50, w: 320, h: 120 }, cr.escuro);
    etiqueta(ctx, d.etiqueta, 1600, 120, 5, cr, 560);
    textoAjustado(ctx, d.nome, { x: 80, y: 210, w: 800, h: 340 }, { cor: cr.texto, alinhar: "left", max: 124, sombra: cr.escuro });
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, 90, 600, 52, cr.texto, "left");
    ctx.save();
    ctx.translate(470, 820);
    ctx.rotate((-3 * Math.PI) / 180);
    sombra(ctx, 30, 14, 0.35);
    ctx.fillStyle = cr.destaque;
    rr(ctx, -400, -165, 800, 330, 40);
    ctx.fill();
    semSombra(ctx);
    preco(ctx, d.preco, d.unidade, { x: -350, y: -135, w: 700, h: 270 }, { cor: cr.destaqueTexto });
    ctx.restore();
  },
  // 2 — Central: nome no topo, produto no meio, preço em estrela
  (ctx, d) => {
    const cr = d.fundo.cores;
    textoAjustado(ctx, d.nome, { x: 160, y: 50, w: 1600, h: 220 }, { cor: cr.texto, linhas: 2, max: 130, sombra: cr.escuro });
    const pc = { x: 520, y: 280, w: 880, h: 740 };
    if (cr.escuro) brilho(ctx, pc, 0.3);
    produto(ctx, d.produto, pc, d.escala);
    etiqueta(ctx, d.etiqueta, 330, 470, -8, cr, 520);
    logo(ctx, d, { x: 60, y: 920, w: 300, h: 120 }, cr.escuro);
    ctx.save();
    sombra(ctx, 30, 14, 0.35);
    ctx.fillStyle = cr.destaque;
    estrela(ctx, 1580, 730, 320, 285, 22);
    ctx.fill();
    ctx.restore();
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, 1580, 560, 40, cr.destaqueTexto);
    preco(ctx, d.preco, d.unidade, { x: 1370, y: 610, w: 420, h: 220 }, { cor: cr.destaqueTexto });
  },
  // 3 — Preço gigante numa estrela à direita
  (ctx, d) => {
    const cr = d.fundo.cores;
    const pc = { x: 80, y: 90, w: 820, h: 690 };
    if (cr.escuro) brilho(ctx, pc);
    produto(ctx, d.produto, pc, d.escala);
    textoAjustado(ctx, d.nome, { x: 60, y: 800, w: 880, h: 230 }, { cor: cr.texto, linhas: 2, max: 110, sombra: cr.escuro });
    ctx.save();
    sombra(ctx, 36, 16, 0.4);
    ctx.fillStyle = cr.destaque;
    estrela(ctx, 1390, 560, 480, 430, 28);
    ctx.fill();
    ctx.restore();
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, 1390, 330, 54, cr.destaqueTexto);
    preco(ctx, d.preco, d.unidade, { x: 1060, y: 390, w: 660, h: 360 }, { cor: cr.destaqueTexto });
    etiqueta(ctx, d.etiqueta, 300, 110, -10, cr, 560);
    logo(ctx, d, { x: 1580, y: 30, w: 300, h: 110 }, cr.escuro);
  },
  // 4 — Faixa diagonal com o nome, preço livre em cima
  (ctx, d) => {
    const cr = d.fundo.cores;
    ctx.save();
    sombra(ctx, 30, 12, 0.35);
    ctx.fillStyle = cr.etiqueta;
    ctx.beginPath();
    ctx.moveTo(0, 760);
    ctx.lineTo(W, 640);
    ctx.lineTo(W, 900);
    ctx.lineTo(0, 1030);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(0, 0);
    // nome dentro da faixa (levemente inclinado, acompanhando)
    ctx.translate(560, 885);
    ctx.rotate(Math.atan2(-120, W));
    textoAjustado(ctx, d.nome, { x: -500, y: -110, w: 1000, h: 220 }, { cor: cr.etiquetaTexto, linhas: 2, max: 100 });
    ctx.restore();
    const pc = { x: 1080, y: 40, w: 800, h: 860 };
    if (cr.escuro) brilho(ctx, pc);
    produto(ctx, d.produto, pc, d.escala);
    logo(ctx, d, { x: 70, y: 40, w: 300, h: 110 }, cr.escuro);
    etiqueta(ctx, d.etiqueta, 820, 100, -3, cr, 480);
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, 80, 230, 52, cr.texto, "left");
    preco(ctx, d.preco, d.unidade, { x: 70, y: 270, w: 960, h: 400 }, {
      cor: cr.destaque,
      alinhar: "esquerda",
      sombra: true,
      contorno: cr.escuro ? undefined : "#FFFFFF",
    });
  },
  // 5 — Etiqueta de gôndola: painel branco à direita
  (ctx, d) => {
    const cr = d.fundo.cores;
    const pc = { x: 80, y: 110, w: 1040, h: 880 };
    if (cr.escuro) brilho(ctx, pc);
    produto(ctx, d.produto, pc, d.escala);
    const p = { x: 1200, y: 60, w: 660, h: 960 };
    ctx.save();
    sombra(ctx, 40, 16, 0.4);
    ctx.fillStyle = "#FFFFFF";
    rr(ctx, p.x, p.y, p.w, p.h, 44);
    ctx.fill();
    semSombra(ctx);
    rr(ctx, p.x, p.y, p.w, p.h, 44);
    ctx.clip();
    ctx.fillStyle = cr.etiqueta === "#FFFFFF" ? "#E30613" : cr.etiqueta;
    ctx.fillRect(p.x, p.y, p.w, 150);
    ctx.restore();
    const corFaixaTexto = cr.etiqueta === "#FFFFFF" ? "#FFFFFF" : cr.etiquetaTexto;
    if (d.etiqueta) {
      textoAjustado(ctx, d.etiqueta, { x: p.x + 40, y: p.y + 20, w: p.w - 80, h: 110 }, { cor: corFaixaTexto, linhas: 1, max: 80 });
    } else {
      logo(ctx, { ...d }, { x: p.x + 40, y: p.y + 25, w: p.w - 80, h: 100 }, true);
    }
    textoAjustado(ctx, d.nome, { x: p.x + 40, y: p.y + 180, w: p.w - 80, h: 330 }, { cor: "#1A1A1A", max: 96 });
    if (d.precoAnterior) precoAntigo(ctx, d.precoAnterior, p.x + p.w / 2, p.y + 560, 46, "#555555");
    preco(ctx, d.preco, d.unidade, { x: p.x + 40, y: p.y + 600, w: p.w - 80, h: 250 }, { cor: "#D7001D" });
    if (d.etiqueta) logo(ctx, d, { x: p.x + 40, y: p.y + 870, w: p.w - 80, h: 70 }, false);
  },
];

/** Desenha a arte completa no canvas (redimensiona para 1920x1080). */
export function desenharArte(canvas: HTMLCanvasElement, d: DadosArte) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  d.fundo.desenhar(ctx);
  ctx.restore();
  const l = layouts[((d.layout % layouts.length) + layouts.length) % layouts.length];
  ctx.save();
  l(ctx, d);
  ctx.restore();
}

/** Gera a imagem final (JPEG) para enviar à TV. */
export function exportarArte(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("falha ao exportar"))), "image/jpeg", 0.9),
  );
}

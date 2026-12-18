// Arte do encarte para Instagram: cabeçalho (logo + título + validade),
// grade automática com N produtos e rodapé com telefone/endereço.
import { F_PRECO, F_TEXTO, brilho, preco, precoAntigo, produto, rr, semSombra, sombra, textoAjustado } from "./render";
import { type Desenhavel, dims } from "./image";
import type { DadosLoja, Encarte, FormatoEncarte } from "../data/types";

export const FORMATOS: Record<FormatoEncarte, { w: number; h: number; nome: string; dica: string }> = {
  feed: { w: 1080, h: 1350, nome: "Feed", dica: "1080×1350 (post em pé)" },
  story: { w: 1080, h: 1920, nome: "Story", dica: "1080×1920" },
  quadrado: { w: 1080, h: 1080, nome: "Quadrado", dica: "1080×1080" },
};

type Ctx = CanvasRenderingContext2D;
type Caixa = { x: number; y: number; w: number; h: number };

export interface TemaEncarte {
  id: string;
  nome: string;
  fundo: [string, string, string]; // gradiente da área dos produtos
  faixa: string; // cabeçalho e rodapé
  faixaPontos: string; // pontinhos decorativos da faixa
  faixaTexto: string;
  placa: string; // placa atrás da logo
  titulo: string; // selo do título
  tituloSombra: string;
  tituloTexto: string;
  selo: string; // selo do preço
  seloTexto: string;
  corNome: string; // nome do produto (estilo solto)
  decorar?: (ctx: Ctx, area: Caixa, k: number) => void;
}

// ---------- decorações ----------
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}
function raios(ctx: Ctx, a: Caixa, cor: string, n = 26) {
  const cx = a.x + a.w / 2, cy = a.y + a.h * 0.45, r = Math.hypot(a.w, a.h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(a.x - 200, a.y, a.w + 400, a.h);
  ctx.clip();
  ctx.fillStyle = cor;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    ctx.fill();
  }
  ctx.restore();
}
function floco(ctx: Ctx, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(-r * 0.25, -r * 0.8);
    ctx.moveTo(0, -r * 0.55);
    ctx.lineTo(r * 0.25, -r * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}
function ovo(ctx: Ctx, x: number, y: number, r: number, cor: string, listra: string, ang: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.75, r, 0, 0, Math.PI * 2);
  ctx.fillStyle = cor;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = listra;
  ctx.lineWidth = r * 0.16;
  for (const yy of [-0.35, 0.05, 0.45]) {
    ctx.beginPath();
    for (let xx = -r; xx <= r; xx += r * 0.2) ctx.lineTo(xx, yy * r + Math.sin(xx / (r * 0.12)) * r * 0.07);
    ctx.stroke();
  }
  ctx.restore();
}

export const TEMAS: TemaEncarte[] = [
  {
    id: "classico", nome: "Clássico azul",
    fundo: ["#1E5BFF", "#0B3BC4", "#061E73"], faixa: "#FFC400", faixaPontos: "rgba(230,120,0,.25)", faixaTexto: "#0B2A8A",
    placa: "#061E73", titulo: "#E30613", tituloSombra: "#8E0012", tituloTexto: "#FFFFFF", selo: "#FFD400", seloTexto: "#D7001D", corNome: "#FFFFFF",
    decorar: (ctx, a) => raios(ctx, a, "rgba(255,255,255,0.04)"),
  },
  {
    id: "vermelho", nome: "Vermelho oferta",
    fundo: ["#FF3B30", "#D7001D", "#7A0010"], faixa: "#FFD400", faixaPontos: "rgba(215,0,29,.18)", faixaTexto: "#8E0012",
    placa: "#7A0010", titulo: "#FFD400", tituloSombra: "#B88A00", tituloTexto: "#C40018", selo: "#FFFFFF", seloTexto: "#D7001D", corNome: "#FFFFFF",
    decorar: (ctx, a) => raios(ctx, a, "rgba(255,255,255,0.06)", 30),
  },
  {
    id: "natal", nome: "Natal",
    fundo: ["#1E8A4C", "#0F5A31", "#07311B"], faixa: "#C8102E", faixaPontos: "rgba(255,255,255,.12)", faixaTexto: "#FFFFFF",
    placa: "#07311B", titulo: "#F5C542", tituloSombra: "#9C7612", tituloTexto: "#8E0F22", selo: "#F5C542", seloTexto: "#B30E26", corNome: "#FFFFFF",
    decorar: (ctx, a, k) => {
      const r = rng(11);
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      for (let i = 0; i < 26; i++) floco(ctx, a.x + r() * a.w, a.y + r() * a.h, (14 + r() * 30) * k);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      for (let i = 0; i < 90; i++) {
        ctx.beginPath();
        ctx.arc(a.x + r() * a.w, a.y + r() * a.h, (1.5 + r() * 3) * k, 0, 7);
        ctx.fill();
      }
      // cordão de luzinhas logo abaixo do cabeçalho
      const cores = ["#F5C542", "#FF4D5E", "#5BD1FF", "#7CFF8A"];
      ctx.strokeStyle = "rgba(0,0,0,.45)";
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      for (let x = 0; x <= a.x * 2 + a.w; x += 8) ctx.lineTo(x, a.y + 18 * k + Math.sin(x / (60 * k)) * 12 * k);
      ctx.stroke();
      let j = 0;
      for (let x = 30 * k; x < a.x * 2 + a.w; x += 70 * k, j++) {
        const y = a.y + 18 * k + Math.sin(x / (60 * k)) * 12 * k;
        ctx.fillStyle = cores[j % 4];
        ctx.shadowColor = cores[j % 4];
        ctx.shadowBlur = 14 * k;
        ctx.beginPath();
        ctx.ellipse(x, y + 11 * k, 7 * k, 10 * k, 0, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    },
  },
  {
    id: "pascoa", nome: "Páscoa",
    fundo: ["#8A5CD6", "#5E33A8", "#341466"], faixa: "#FFD84D", faixaPontos: "rgba(255,122,182,.35)", faixaTexto: "#4A1F8C",
    placa: "#341466", titulo: "#FF7AB6", tituloSombra: "#B83C78", tituloTexto: "#FFFFFF", selo: "#FFD84D", seloTexto: "#5E1FA8", corNome: "#FFFFFF",
    decorar: (ctx, a, k) => {
      const r = rng(5);
      const cores = ["#FFB3D1", "#B8F0D2", "#FFE08A", "#BFD7FF", "#E2C8FF"];
      ctx.save();
      ctx.globalAlpha = 0.18;
      for (let i = 0; i < 16; i++) ovo(ctx, a.x + r() * a.w, a.y + r() * a.h, (26 + r() * 34) * k, cores[i % 5], "rgba(255,255,255,.8)", (r() - 0.5) * 1.2);
      ctx.restore();
    },
  },
  {
    id: "black", nome: "Black Friday",
    fundo: ["#2A2A2A", "#151515", "#050505"], faixa: "#FFD400", faixaPontos: "rgba(0,0,0,.18)", faixaTexto: "#111111",
    placa: "#000000", titulo: "#FFD400", tituloSombra: "#8A7300", tituloTexto: "#111111", selo: "#FFD400", seloTexto: "#111111", corNome: "#FFFFFF",
    decorar: (ctx, a) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, a.y, a.x * 2 + a.w, a.h);
      ctx.clip();
      ctx.fillStyle = "rgba(255,212,0,0.05)";
      for (let x = -a.h; x < a.w + a.h; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, a.y + a.h);
        ctx.lineTo(x + 40, a.y + a.h);
        ctx.lineTo(x + 40 + a.h, a.y);
        ctx.lineTo(x + a.h, a.y);
        ctx.fill();
      }
      ctx.restore();
    },
  },
  {
    id: "hortifruti", nome: "Verde hortifrúti",
    fundo: ["#43C14F", "#1E9A35", "#0E5E1F"], faixa: "#FFD400", faixaPontos: "rgba(30,154,53,.22)", faixaTexto: "#0E5E1F",
    placa: "#0E5E1F", titulo: "#FF7A00", tituloSombra: "#A34E00", tituloTexto: "#FFFFFF", selo: "#FFD400", seloTexto: "#0E5E1F", corNome: "#FFFFFF",
    decorar: (ctx, a, k) => {
      const r = rng(9);
      ctx.save();
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`;
        ctx.beginPath();
        ctx.arc(a.x + r() * a.w, a.y + r() * a.h, (40 + r() * 160) * k, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    },
  },
  {
    id: "dourado", nome: "Noite dourada",
    fundo: ["#1B2233", "#0D111C", "#05070C"], faixa: "#F5C542", faixaPontos: "rgba(0,0,0,.15)", faixaTexto: "#14110A",
    placa: "#05070C", titulo: "#F5C542", tituloSombra: "#8A6A12", tituloTexto: "#14110A", selo: "#F5C542", seloTexto: "#14110A", corNome: "#FFFFFF",
    decorar: (ctx, a) => raios(ctx, a, "rgba(245,197,66,0.045)", 36),
  },
];

export const TITULOS_PRONTOS = [
  "PROMOÇÃO",
  "PROMOÇÕES DA SEMANA",
  "OFERTAS DO FIM DE SEMANA",
  "OFERTAS DE NATAL",
  "ESPECIAL DE PÁSCOA",
  "BLACK FRIDAY",
  "SÓ HOJE!",
];

export const temaPorId = (id: string) => TEMAS.find((t) => t.id === id) ?? TEMAS[0];

const dataBR = (iso: string, comAno: boolean) => {
  const [a, m, d] = iso.split("-");
  return comAno ? `${d}/${m}/${a}` : `${d}/${m}`;
};
export function textoValidade(de: string, ate: string): string {
  if (de && ate) return `OFERTAS VÁLIDAS DE ${dataBR(de, de.slice(0, 4) !== ate.slice(0, 4))} A ${dataBR(ate, true)}`;
  if (ate) return `OFERTAS VÁLIDAS ATÉ ${dataBR(ate, true)}`;
  if (de) return `OFERTAS A PARTIR DE ${dataBR(de, true)}`;
  return "";
}

// ---------- partes ----------
function faixa(ctx: Ctx, t: TemaEncarte, c: Caixa, k: number) {
  ctx.save();
  ctx.fillStyle = t.faixa;
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.beginPath();
  ctx.rect(c.x, c.y, c.w, c.h);
  ctx.clip();
  ctx.fillStyle = t.faixaPontos;
  const passo = 16 * k;
  for (let y = c.y; y < c.y + c.h + passo; y += passo) {
    for (let x = c.x + ((y / passo) % 2 ? passo / 2 : 0); x < c.x + c.w + passo; x += passo) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6 * k * (0.4 + (x - c.x) / c.w), 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
}

function logo(ctx: Ctx, img: Desenhavel | null, c: Caixa, corTexto: string) {
  if (!img) {
    textoAjustado(ctx, "SUA LOGO AQUI", c, { cor: corTexto, linhas: 2, max: c.h * 0.4, min: 12, fonte: F_PRECO, peso: 400 });
    return;
  }
  const { w, h } = dims(img);
  const s = Math.min(c.w / w, c.h / h);
  ctx.save();
  sombra(ctx, 14, 4, 0.35);
  ctx.drawImage(img, c.x + (c.w - w * s) / 2, c.y + (c.h - h * s) / 2, w * s, h * s);
  ctx.restore();
}

function seloTitulo(ctx: Ctx, t: TemaEncarte, texto: string, c: Caixa, ang: number) {
  ctx.save();
  ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
  ctx.rotate((ang * Math.PI) / 180);
  const d = c.h * 0.09;
  ctx.fillStyle = t.tituloSombra;
  rr(ctx, -c.w / 2 + d, -c.h / 2 + d, c.w, c.h, c.h * 0.12);
  ctx.fill();
  ctx.fillStyle = t.titulo;
  sombra(ctx, 20, 8, 0.3);
  rr(ctx, -c.w / 2, -c.h / 2, c.w, c.h, c.h * 0.12);
  ctx.fill();
  semSombra(ctx);
  textoAjustado(ctx, texto || "PROMOÇÃO", { x: -c.w / 2 + c.h * 0.22, y: -c.h / 2 + c.h * 0.1, w: c.w - c.h * 0.44, h: c.h * 0.8 }, {
    cor: t.tituloTexto, linhas: 2, max: c.h * 0.78, min: 20, fonte: F_PRECO, peso: 400,
  });
  ctx.restore();
}

function seloPreco(ctx: Ctx, t: TemaEncarte, centavos: number, unidade: string, cx: number, cy: number, w: number) {
  const h = w * 0.44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-5 * Math.PI) / 180);
  sombra(ctx, 16, 6, 0.35);
  ctx.fillStyle = t.selo;
  rr(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  semSombra(ctx);
  preco(ctx, centavos, unidade, { x: -w / 2 + h * 0.3, y: -h / 2 + h * 0.14, w: w - h * 0.6, h: h * 0.72 }, { cor: t.seloTexto });
  ctx.restore();
}

/** Escolhe colunas/linhas para os produtos ficarem o maior possível. */
function grade(n: number, a: Caixa) {
  let melhor = { cols: 1, rows: n, nota: 0 };
  for (let cols = 1; cols <= Math.min(4, n); cols++) {
    const rows = Math.ceil(n / cols);
    const nota = Math.min(a.w / cols, (a.h / rows) * 0.86);
    if (nota > melhor.nota) melhor = { cols, rows, nota };
  }
  return melhor;
}

export interface RecursosEncarte {
  logoBranca: Desenhavel | null;
  logoPreta: Desenhavel | null;
  fundoImagem: Desenhavel | null;
  imagens: Map<string, Desenhavel>; // imagemBlobId -> imagem já recortada
}

export function desenharEncarte(canvas: HTMLCanvasElement, e: Encarte, formato: FormatoEncarte, loja: DadosLoja, r: RecursosEncarte) {
  const { w: W, h: H } = FORMATOS[formato];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const t = temaPorId(e.tema);
  const k = W / 1080;
  const story = formato === "story";
  const m = 44 * k;

  // alturas do cabeçalho e rodapé
  const hCab = (story ? 470 : formato === "feed" ? 290 : 250) * k;
  const temRodape = Boolean(loja.telefone || loja.endereco || loja.instagram);
  const hRod = temRodape ? (story ? 190 : 128) * k : 26 * k;

  // ---------- fundo ----------
  const area: Caixa = { x: 0, y: hCab, w: W, h: H - hCab - hRod };
  if (r.fundoImagem) {
    const { w, h } = dims(r.fundoImagem);
    const s = Math.max(W / w, H / h);
    ctx.drawImage(r.fundoImagem, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s);
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.fillRect(0, 0, W, H);
  } else {
    const g = ctx.createRadialGradient(W / 2, area.y + area.h * 0.4, 40 * k, W / 2, area.y + area.h * 0.4, Math.max(W, H) * 0.8);
    g.addColorStop(0, t.fundo[0]);
    g.addColorStop(0.55, t.fundo[1]);
    g.addColorStop(1, t.fundo[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    t.decorar?.(ctx, area, k);
  }

  // ---------- cabeçalho ----------
  faixa(ctx, t, { x: 0, y: 0, w: W, h: hCab }, k);
  ctx.save();
  sombra(ctx, 24, 8, 0.35);
  ctx.fillStyle = "rgba(0,0,0,.001)";
  ctx.fillRect(0, hCab - 2, W, 2);
  ctx.restore();
  const validade = textoValidade(e.validadeDe, e.validadeAte);
  const logoImg = r.logoBranca ?? r.logoPreta;

  if (story) {
    // logo em placa centralizada, título embaixo
    const pw = W * 0.72, ph = 190 * k;
    ctx.save();
    sombra(ctx, 24, 8, 0.35);
    ctx.fillStyle = t.placa;
    rr(ctx, (W - pw) / 2, m, pw, ph, 36 * k);
    ctx.fill();
    ctx.restore();
    logo(ctx, logoImg, { x: (W - pw) / 2 + 30 * k, y: m + 18 * k, w: pw - 60 * k, h: ph - 36 * k }, "#fff");
    seloTitulo(ctx, t, e.titulo, { x: W * 0.09, y: m + ph + 34 * k, w: W * 0.82, h: 130 * k }, -2.5);
    if (validade)
      textoAjustado(ctx, validade, { x: m, y: hCab - 70 * k, w: W - 2 * m, h: 50 * k }, { cor: t.faixaTexto, linhas: 1, max: 40 * k, min: 12, fonte: F_PRECO, peso: 400 });
  } else {
    // placa da logo à esquerda (borda inclinada), título à direita
    const pw = W * (formato === "quadrado" ? 0.44 : 0.46);
    ctx.save();
    sombra(ctx, 24, 8, 0.4);
    ctx.fillStyle = t.placa;
    ctx.beginPath();
    ctx.moveTo(0, m * 0.6);
    ctx.lineTo(pw, m * 0.6);
    ctx.lineTo(pw + 50 * k, hCab / 2);
    ctx.lineTo(pw, hCab - m * 0.6);
    ctx.lineTo(0, hCab - m * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    logo(ctx, logoImg, { x: m * 0.7, y: m * 0.6 + 16 * k, w: pw - m * 0.7 - 10 * k, h: hCab - m * 1.2 - 32 * k }, "#fff");
    const tx = pw + 80 * k, tw = W - tx - m * 0.7;
    const th = (formato === "quadrado" ? 118 : 132) * k;
    const ty = validade ? hCab / 2 - th / 2 - 22 * k : hCab / 2 - th / 2;
    seloTitulo(ctx, t, e.titulo, { x: tx, y: ty, w: tw, h: th }, -3);
    if (validade)
      textoAjustado(ctx, validade, { x: tx - 10 * k, y: ty + th + 14 * k, w: tw + 10 * k, h: 44 * k }, { cor: t.faixaTexto, linhas: 1, max: 34 * k, min: 12, fonte: F_PRECO, peso: 400 });
  }

  // ---------- produtos ----------
  const itens = e.itens;
  if (itens.length) {
    const gArea: Caixa = { x: m * 0.6, y: area.y + (story ? 40 : 26) * k, w: W - m * 1.2, h: area.h - (story ? 70 : 44) * k };
    const { cols, rows } = grade(itens.length, gArea);
    const cw = gArea.w / cols, ch = gArea.h / rows;
    itens.forEach((it, i) => {
      const row = Math.floor(i / cols);
      const naLinha = row === rows - 1 ? itens.length - row * cols : cols;
      const col = i - row * cols;
      const x0 = gArea.x + (gArea.w - naLinha * cw) / 2 + col * cw; // última linha centralizada
      const cel: Caixa = { x: x0, y: gArea.y + row * ch, w: cw, h: ch };
      const p = Math.min(cw, ch) * 0.045;
      const card: Caixa = { x: cel.x + p, y: cel.y + p, w: cel.w - 2 * p, h: cel.h - 2 * p };
      const hNome = Math.min(card.h * 0.22, card.w * 0.26);
      const prod: Caixa = { x: card.x + card.w * 0.07, y: card.y + card.h * 0.05, w: card.w * 0.86, h: card.h - hNome - card.h * 0.07 };
      const cartoes = e.estilo === "cartoes";
      if (cartoes) {
        ctx.save();
        sombra(ctx, 22 * k, 8 * k, 0.3);
        ctx.fillStyle = "#FFFFFF";
        rr(ctx, card.x, card.y, card.w, card.h, 26 * k);
        ctx.fill();
        ctx.restore();
      } else {
        brilho(ctx, prod, 0.22);
      }
      const img = it.imagemBlobId ? r.imagens.get(it.imagemBlobId) ?? null : null;
      produto(ctx, img, { x: prod.x, y: prod.y, w: prod.w * 0.82, h: prod.h }, it.escala);
      // selo de preço no canto inferior direito da foto
      const sw = Math.min(card.w * 0.58, prod.h * 0.9);
      const scx = card.x + card.w - sw / 2 - card.w * 0.03;
      const scy = prod.y + prod.h - sw * 0.2;
      if (it.precoAnterior && it.precoAnterior > it.preco) {
        const tam = Math.max(12, sw * 0.12);
        ctx.save();
        ctx.font = `800 ${tam}px ${F_TEXTO}`;
        const lw = ctx.measureText(`DE R$ 00,00`).width * 1.15;
        ctx.fillStyle = "rgba(255,255,255,.92)";
        sombra(ctx, 8, 2, 0.2);
        rr(ctx, scx - lw / 2, scy - sw * 0.32 - tam * 0.8, lw, tam * 1.6, tam * 0.8);
        ctx.fill();
        ctx.restore();
        precoAntigo(ctx, it.precoAnterior, scx, scy - sw * 0.32, tam, "#333333");
      }
      seloPreco(ctx, t, it.preco, it.unidade, scx, scy, sw);
      textoAjustado(ctx, it.nome || "PRODUTO", { x: card.x + card.w * 0.05, y: card.y + card.h - hNome, w: card.w * 0.9, h: hNome * 0.9 }, {
        cor: cartoes ? "#1A1A1A" : t.corNome, linhas: 2, max: Math.min(card.w * 0.11, hNome * 0.48), min: 12, fonte: F_PRECO, peso: 400, sombra: !cartoes,
      });
    });
  }

  // ---------- rodapé ----------
  faixa(ctx, t, { x: 0, y: H - hRod, w: W, h: hRod }, k);
  if (temRodape) {
    const l1 = [loja.telefone, loja.endereco].filter(Boolean).join("  |  ");
    const l2 = loja.instagram ? `@${loja.instagram.replace(/^@/, "")}` : "";
    const y = H - hRod + (story ? 40 : 20) * k;
    const altura = hRod - (story ? 80 : 40) * k;
    if (l2 && l1) {
      textoAjustado(ctx, l1, { x: m, y, w: W - 2 * m, h: altura * 0.58 }, { cor: t.faixaTexto, linhas: 1, max: 46 * k, min: 12, fonte: F_PRECO, peso: 400 });
      textoAjustado(ctx, l2, { x: m, y: y + altura * 0.6, w: W - 2 * m, h: altura * 0.4 }, { cor: t.faixaTexto, linhas: 1, max: 32 * k, min: 12, fonte: F_TEXTO, peso: 800, maiusculas: false });
    } else {
      textoAjustado(ctx, l1 || l2, { x: m, y, w: W - 2 * m, h: altura }, { cor: t.faixaTexto, linhas: 2, max: 48 * k, min: 12, fonte: F_PRECO, peso: 400, maiusculas: !l2 || Boolean(l1) });
    }
  }
}

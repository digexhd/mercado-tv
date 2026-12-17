// Fundos padrão desenhados por código (não precisam de arquivos) e
// adaptação dos fundos enviados pelo administrador.
import { brilhoMedio, type Desenhavel, dims } from "./image";

export const W = 1920;
export const H = 1080;

export interface Cores {
  texto: string; // nome do produto
  destaque: string; // fundo da caixa de preço / etiqueta
  destaqueTexto: string; // cor do preço dentro da caixa
  etiqueta: string; // fundo da etiqueta "OFERTA!"
  etiquetaTexto: string;
  escuro: boolean; // fundo escuro? (define logo branca ou preta)
}

export interface Fundo {
  id: string;
  nome: string;
  cores: Cores;
  desenhar: (ctx: CanvasRenderingContext2D) => void;
}

// ---------- ajudantes de desenho ----------
function raios(ctx: CanvasRenderingContext2D, cx: number, cy: number, n: number, cor: string) {
  ctx.save();
  ctx.fillStyle = cor;
  const r = Math.hypot(W, H);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = a0 + Math.PI / n;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
    ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function gradLinear(ctx: CanvasRenderingContext2D, stops: string[], x0 = 0, y0 = 0, x1 = W, y1 = H) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function vinheta(ctx: CanvasRenderingContext2D, forca = 0.45) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 1.1);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${forca})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// gerador pseudoaleatório fixo, para o fundo sair sempre igual
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ---------- fundos padrão ----------
export const FUNDOS_PADRAO: Fundo[] = [
  {
    id: "raios-vermelhos",
    nome: "Raios vermelhos",
    cores: { texto: "#FFFFFF", destaque: "#FFD400", destaqueTexto: "#D7001D", etiqueta: "#FFD400", etiquetaTexto: "#C40018", escuro: true },
    desenhar(ctx) {
      const g = ctx.createRadialGradient(W * 0.32, H * 0.5, 50, W * 0.32, H * 0.5, W);
      g.addColorStop(0, "#FF3B30");
      g.addColorStop(0.55, "#D7001D");
      g.addColorStop(1, "#8E0012");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      raios(ctx, W * 0.32, H * 0.5, 28, "rgba(255,255,255,0.07)");
      vinheta(ctx, 0.35);
    },
  },
  {
    id: "amarelo-oferta",
    nome: "Amarelo oferta",
    cores: { texto: "#B00016", destaque: "#E30613", destaqueTexto: "#FFFFFF", etiqueta: "#E30613", etiquetaTexto: "#FFFFFF", escuro: false },
    desenhar(ctx) {
      gradLinear(ctx, ["#FFE14D", "#FFD000", "#FFB800"]);
      ctx.fillStyle = "rgba(227,6,19,0.10)";
      for (let y = 0; y < H + 40; y += 38) {
        for (let x = (y / 38) % 2 ? 19 : 0; x < W + 40; x += 38) {
          const r = 3 + 6 * (x / W);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // faixa vermelha inferior
      ctx.fillStyle = "#E30613";
      ctx.beginPath();
      ctx.moveTo(0, H - 70);
      ctx.lineTo(W, H - 130);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
    },
  },
  {
    id: "azul-listras",
    nome: "Azul listrado",
    cores: { texto: "#FFFFFF", destaque: "#FFD400", destaqueTexto: "#0B2A8A", etiqueta: "#E30613", etiquetaTexto: "#FFFFFF", escuro: true },
    desenhar(ctx) {
      gradLinear(ctx, ["#1E5BFF", "#0B3BC4", "#061E73"]);
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-Math.PI / 5);
      for (let x = -W * 1.5; x < W * 1.5; x += 120) ctx.fillRect(x, -H * 1.5, 55, H * 3);
      ctx.restore();
      vinheta(ctx, 0.3);
    },
  },
  {
    id: "verde-hortifruti",
    nome: "Verde hortifrúti",
    cores: { texto: "#FFFFFF", destaque: "#FFD400", destaqueTexto: "#0E5E1F", etiqueta: "#FF7A00", etiquetaTexto: "#FFFFFF", escuro: true },
    desenhar(ctx) {
      gradLinear(ctx, ["#43C14F", "#1E9A35", "#0E5E1F"], 0, 0, W * 0.6, H);
      const r = rng(7);
      for (let i = 0; i < 22; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.06})`;
        ctx.beginPath();
        ctx.arc(r() * W, r() * H, 40 + r() * 220, 0, Math.PI * 2);
        ctx.fill();
      }
      vinheta(ctx, 0.3);
    },
  },
  {
    id: "laranja-festa",
    nome: "Laranja vibrante",
    cores: { texto: "#FFFFFF", destaque: "#FFFFFF", destaqueTexto: "#E2271A", etiqueta: "#FFE14D", etiquetaTexto: "#C40018", escuro: true },
    desenhar(ctx) {
      gradLinear(ctx, ["#FFB21E", "#FF6A13", "#E2271A"]);
      const r = rng(42);
      const cores = ["#FFE14D", "#FFFFFF", "#C40018", "#FFD0A0"];
      for (let i = 0; i < 90; i++) {
        ctx.save();
        ctx.globalAlpha = 0.18 + r() * 0.25;
        ctx.fillStyle = cores[i % cores.length];
        ctx.translate(r() * W, r() * H);
        ctx.rotate(r() * Math.PI);
        ctx.fillRect(-14, -5, 28, 10);
        ctx.restore();
      }
      vinheta(ctx, 0.25);
    },
  },
  {
    id: "noite-dourada",
    nome: "Noite dourada",
    cores: { texto: "#FFFFFF", destaque: "#F5C542", destaqueTexto: "#14110A", etiqueta: "#F5C542", etiquetaTexto: "#14110A", escuro: true },
    desenhar(ctx) {
      gradLinear(ctx, ["#1B2233", "#0D111C", "#05070C"]);
      raios(ctx, W * 0.3, H * 0.55, 36, "rgba(245,197,66,0.04)");
      ctx.strokeStyle = "rgba(245,197,66,0.55)";
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, W - 72, H - 72);
      vinheta(ctx, 0.4);
    },
  },
];

/** Converte um fundo enviado (imagem) em Fundo, escolhendo cores pelo brilho. */
export function fundoDeImagem(id: string, nome: string, img: Desenhavel): Fundo {
  const escuro = brilhoMedio(img) < 0.55;
  return {
    id,
    nome,
    cores: escuro
      ? { texto: "#FFFFFF", destaque: "#FFD400", destaqueTexto: "#D7001D", etiqueta: "#E30613", etiquetaTexto: "#FFFFFF", escuro }
      : { texto: "#1A1A1A", destaque: "#E30613", destaqueTexto: "#FFFFFF", etiqueta: "#E30613", etiquetaTexto: "#FFFFFF", escuro },
    desenhar(ctx) {
      // "cover": preenche a tela inteira sem distorcer
      const { w, h } = dims(img);
      const k = Math.max(W / w, H / h);
      ctx.drawImage(img, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
    },
  };
}

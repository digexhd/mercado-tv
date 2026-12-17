// Música de fundo da TV: toca a playlist em sequência (ou aleatória),
// com fade ao entrar e sair de vídeos com áudio.
// Faixas: arquivos enviados (MP3...) ou links do YouTube (player escondido).
import { baixarArquivo } from "../data/api";
import type { ConfigAudio, Faixa } from "../data/types";

// ---------- YouTube IFrame API ----------
interface YTPlayer {
  loadVideoById(id: string): void;
  loadPlaylist(o: { list: string; listType: "playlist" }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  setVolume(v: number): void;
  setShuffle(b: boolean): void;
  setLoop(b: boolean): void;
  destroy(): void;
}
type YTNamespace = {
  Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer;
  PlayerState: { ENDED: number; PLAYING: number };
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}
let ytPronto: Promise<YTNamespace> | null = null;
function carregarYouTube(): Promise<YTNamespace> {
  if (!ytPronto) {
    ytPronto = new Promise((resolve, reject) => {
      if (window.YT?.Player) return resolve(window.YT);
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => reject(new Error("sem YouTube"));
      window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
      document.head.appendChild(s);
      setTimeout(() => reject(new Error("YouTube demorou")), 15000);
    }).catch((e) => {
      ytPronto = null;
      throw e;
    }) as Promise<YTNamespace>;
  }
  return ytPronto;
}

/** Extrai id do vídeo e/ou da playlist de um link do YouTube. */
export function lerLinkYouTube(link: string): { videoId?: string; listaId?: string } | null {
  try {
    const u = new URL(link.trim());
    const host = u.hostname.replace(/^www\.|^m\.|^music\./, "");
    let videoId: string | undefined;
    if (host === "youtu.be") videoId = u.pathname.slice(1);
    else if (host === "youtube.com") {
      videoId = u.searchParams.get("v") ?? undefined;
      const m = u.pathname.match(/^\/(shorts|live|embed)\/([\w-]{11})/);
      if (m) videoId = m[2];
    } else return null;
    const listaId = u.searchParams.get("list") ?? undefined;
    if (videoId && !/^[\w-]{11}$/.test(videoId)) videoId = undefined;
    return videoId || listaId ? { videoId, listaId } : null;
  } catch {
    return null;
  }
}

// ---------- motor ----------
export class MusicaFundo {
  private cfg: ConfigAudio;
  private ordem: Faixa[] = [];
  private pos = -1;
  readonly audio = new Audio();
  private yt: YTPlayer | null = null;
  private ytEl: HTMLDivElement | null = null;
  private atual: Faixa | null = null;
  private nivel = 1; // 0..1 multiplicador (fades)
  private fadeTimer: number | undefined;
  private abaixada = false;
  private pausadaManual = false;
  private parada = false;
  private falhasSeguidas = 0;
  private urls = new Map<string, string>();

  constructor(cfg: ConfigAudio) {
    this.cfg = cfg;
    this.audio.preload = "auto";
    this.audio.onended = () => this.proxima();
    this.audio.onerror = () => this.falhou();
    this.reordenar();
  }

  /** Atualiza as configurações vindas do painel sem interromper a música. */
  atualizar(cfg: ConfigAudio) {
    const mudouLista =
      JSON.stringify(cfg.faixas.map((f) => f.id)) !== JSON.stringify(this.cfg.faixas.map((f) => f.id)) ||
      cfg.aleatorio !== this.cfg.aleatorio;
    const ligou = cfg.ativo && !this.cfg.ativo;
    this.cfg = cfg;
    if (!cfg.ativo || !cfg.faixas.length) {
      this.pararTudo();
      return;
    }
    if (mudouLista) {
      this.reordenar();
      // continua tocando a atual se ela ainda existe; senão troca
      if (!this.atual || !cfg.faixas.some((f) => f.id === this.atual!.id)) this.proxima();
      else this.pos = Math.max(0, this.ordem.findIndex((f) => f.id === this.atual!.id));
    }
    if (ligou || this.parada) {
      this.parada = false;
      if (!this.atual) this.proxima();
    }
    this.aplicarVolume();
  }

  iniciar() {
    this.parada = false;
    if (this.cfg.ativo && this.cfg.faixas.length && !this.atual) this.proxima();
  }

  /** Baixa os MP3 para o aparelho (tocar sem internet). */
  async prepararArquivos() {
    for (const f of this.cfg.faixas) {
      if (f.tipo === "arquivo" && f.arquivo && !this.urls.has(f.arquivo)) {
        const b = await baixarArquivo(f.arquivo);
        if (b) this.urls.set(f.arquivo, URL.createObjectURL(b));
      }
    }
  }

  // Vídeo com áudio começou / terminou
  entrarVideo() {
    if (this.abaixada) return;
    this.abaixada = true;
    const alvo = this.cfg.duranteVideo === "pausar" ? 0 : this.cfg.volumeDuranteVideo / this.cfg.volumeMusica || 0;
    this.fade(Math.min(1, alvo), this.cfg.fadeOut, () => {
      if (this.cfg.duranteVideo === "pausar" || alvo === 0) this.pausarSaida();
    });
  }
  sairVideo() {
    if (!this.abaixada) return;
    this.abaixada = false;
    if (!this.pausadaManual) this.retomarSaida();
    this.fade(1, this.cfg.fadeIn);
  }

  // Comandos do painel (pausar/retomar apresentação)
  pausar() {
    this.pausadaManual = true;
    this.fade(0, 0.6, () => this.pausarSaida());
  }
  retomar() {
    this.pausadaManual = false;
    if (this.abaixada) return;
    this.retomarSaida();
    this.fade(1, this.cfg.fadeIn);
  }

  destruir() {
    this.pararTudo();
    this.yt?.destroy();
    this.ytEl?.remove();
    for (const u of this.urls.values()) URL.revokeObjectURL(u);
  }

  // ---------- internos ----------
  private reordenar() {
    this.ordem = [...this.cfg.faixas];
    if (this.cfg.aleatorio) {
      for (let i = this.ordem.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.ordem[i], this.ordem[j]] = [this.ordem[j], this.ordem[i]];
      }
    }
    this.pos = -1;
  }

  private pararTudo() {
    this.parada = true;
    clearTimeout(this.fadeTimer);
    this.audio.pause();
    this.yt?.stopVideo();
    this.atual = null;
  }

  private volumeReal() {
    return Math.max(0, Math.min(1, (this.cfg.volumeMusica / 100) * this.nivel));
  }
  private aplicarVolume() {
    const v = this.volumeReal();
    this.audio.volume = v;
    this.yt?.setVolume(Math.round(v * 100));
  }

  private fade(alvo: number, segundos: number, fim?: () => void) {
    clearInterval(this.fadeTimer);
    const inicio = this.nivel;
    const passos = Math.max(1, Math.round((segundos * 1000) / 50));
    let k = 0;
    this.fadeTimer = window.setInterval(() => {
      k++;
      this.nivel = inicio + ((alvo - inicio) * k) / passos;
      this.aplicarVolume();
      if (k >= passos) {
        clearInterval(this.fadeTimer);
        fim?.();
      }
    }, 50);
  }

  private pausarSaida() {
    this.audio.pause();
    this.yt?.pauseVideo();
  }
  private retomarSaida() {
    if (!this.atual) return this.proxima();
    if (this.atual.tipo === "arquivo") this.audio.play().catch(() => {});
    else this.yt?.playVideo();
  }

  private falhou() {
    this.falhasSeguidas++;
    // se todas as faixas falharem (ex.: sem internet só com YouTube), tenta de novo em 30 s
    if (this.falhasSeguidas >= Math.max(1, this.ordem.length)) {
      this.falhasSeguidas = 0;
      this.atual = null;
      window.setTimeout(() => !this.parada && this.proxima(), 30000);
      return;
    }
    this.proxima();
  }

  private async proxima() {
    if (this.parada || !this.cfg.ativo || !this.ordem.length) return;
    this.pos = (this.pos + 1) % this.ordem.length;
    if (this.pos === 0 && this.cfg.aleatorio && this.atual) this.reordenar(), (this.pos = 0);
    const f = this.ordem[this.pos];
    this.atual = f;
    const tocar = !this.abaixada && !this.pausadaManual;

    if (f.tipo === "arquivo" && f.arquivo) {
      this.yt?.stopVideo();
      let url = this.urls.get(f.arquivo);
      if (!url) {
        const b = await baixarArquivo(f.arquivo);
        if (b) this.urls.set(f.arquivo, (url = URL.createObjectURL(b)));
      }
      if (!url) return this.falhou();
      this.audio.src = url;
      this.aplicarVolume();
      if (tocar) this.audio.play().then(() => (this.falhasSeguidas = 0)).catch(() => this.falhou());
      return;
    }

    // YouTube
    this.audio.pause();
    try {
      const YT = await carregarYouTube();
      if (!this.yt) await this.criarYouTube(YT);
      if (f.youtubeLista) {
        this.yt!.loadPlaylist({ list: f.youtubeLista, listType: "playlist" });
        this.yt!.setLoop(false);
      } else if (f.youtubeId) {
        this.yt!.loadVideoById(f.youtubeId);
      }
      this.aplicarVolume();
      if (!tocar) setTimeout(() => this.yt?.pauseVideo(), 800);
    } catch {
      this.falhou();
    }
  }

  private criarYouTube(YT: YTNamespace): Promise<void> {
    return new Promise((resolve) => {
      // o YouTube exige um player de pelo menos 200x200: fica atrás da apresentação
      this.ytEl = document.createElement("div");
      Object.assign(this.ytEl.style, { position: "fixed", left: "0", bottom: "0", width: "200px", height: "200px", opacity: "0", pointerEvents: "none", zIndex: "-1" });
      const alvo = document.createElement("div");
      this.ytEl.appendChild(alvo);
      document.body.appendChild(this.ytEl);
      this.yt = new YT.Player(alvo, {
        width: 200,
        height: 200,
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1 },
        events: {
          onReady: () => resolve(),
          onStateChange: (e: { data: number }) => {
            if (e.data === YT.PlayerState.PLAYING) {
              this.falhasSeguidas = 0;
              this.aplicarVolume();
            }
            // fim de vídeo único (playlists seguem sozinhas e voltam ao fim)
            if (e.data === YT.PlayerState.ENDED) {
              if (this.atual?.youtubeLista && this.ordem.length === 1) this.yt?.playVideo();
              else this.proxima();
            }
          },
          onError: () => this.falhou(), // vídeo removido ou sem permissão de incorporar
        },
      });
    });
  }
}

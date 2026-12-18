// Tela da TV: toca a apresentação publicada em loop, em tela cheia.
// - Guarda os arquivos no aparelho (continua tocando se a internet cair)
// - Verifica a cada 5 s se há nova versão publicada ou um comando do painel
// - Também é usada como "Visualizar" dentro do painel (prop previa)
import { useCallback, useEffect, useRef, useState } from "react";
import { baixarArquivo, estadoTv, lerConfig, MODO } from "../data/api";
import { AUDIO_PADRAO, type ComandoTv, type ConfigAudio, type Publicado, type SlidePublicado } from "../data/types";
import { MusicaFundo } from "./musica";
import "./player.css";

const TRANSICAO_MS = 900;
const INTERVALO_CONSULTA = 5000;
const CHAVE_ULTIMO = "mtv_ultimo_publicado";
const CHAVE_SEQ = "mtv_ultimo_comando";
const CHAVE_AUTO = "mtv_iniciar_sozinho";
const CHAVE_AUDIO = "mtv_ultimo_audio";

type Camada = { chave: number; slide: SlidePublicado; url: string };

const lerLocal = <T,>(k: string, padrao: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : padrao;
  } catch {
    return padrao;
  }
};
const gravarLocal = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* sem armazenamento: segue sem cache */
  }
};

// imagens já decodificadas (prontas para aparecer na hora)
const decodificadas = new Set<string>();
const guardadas: HTMLImageElement[] = [];
function decodificar(url: string): Promise<void> {
  if (decodificadas.has(url)) return Promise.resolve();
  const img = new Image();
  img.src = url;
  const pronto = (img.decode ? img.decode() : new Promise<void>((r) => (img.onload = () => r())))
    .catch(() => {})
    .then(() => {
      decodificadas.add(url);
      guardadas.push(img);
      if (guardadas.length > 4) guardadas.shift();
    });
  // limite: se demorar demais, mostra assim mesmo
  return Promise.race([pronto, new Promise<void>((r) => setTimeout(r, 6000))]).then(() => {
    decodificadas.add(url);
  });
}

// arquivos já carregados (arquivo -> URL local)
const urls = new Map<string, string>();
async function prepararArquivos(p: Publicado): Promise<boolean> {
  let ok = true;
  for (const s of p.slides) {
    if (urls.has(s.arquivo)) continue;
    const b = await baixarArquivo(s.arquivo);
    if (b) urls.set(s.arquivo, URL.createObjectURL(b));
    else ok = false;
  }
  return ok;
}
function liberarNaoUsados(p: Publicado) {
  const usados = new Set(p.slides.map((s) => s.arquivo));
  for (const [k, u] of urls) {
    if (!usados.has(k)) {
      URL.revokeObjectURL(u);
      urls.delete(k);
    }
  }
}

interface Props {
  previa?: Publicado;
  aoFechar?: () => void;
}

export default function Player({ previa, aoFechar }: Props) {
  const modoPrevia = Boolean(previa);
  const [iniciado, setIniciado] = useState(modoPrevia || lerLocal(CHAVE_AUTO, false));
  const [autoIniciar, setAutoIniciar] = useState(lerLocal(CHAVE_AUTO, false));
  const [codigo, setCodigo] = useState<string | null>(null);
  const [publicado, setPublicado] = useState<Publicado | null>(previa ?? lerLocal<Publicado | null>(CHAVE_ULTIMO, null));
  const [pronto, setPronto] = useState(false);
  const [camadas, setCamadas] = useState<Camada[]>([]);
  const [pausado, setPausado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [semInternet, setSemInternet] = useState(false);

  const indice = useRef(-1);
  const chave = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const atual = useRef<Publicado | null>(publicado);
  const pendente = useRef<Publicado | null>(null);
  const pausadoRef = useRef(false);
  const ultimoSeq = useRef<number | null>(modoPrevia ? 0 : lerLocal<number | null>(CHAVE_SEQ, null));
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musica = useRef<MusicaFundo | null>(null);
  const audioCfg = useRef<ConfigAudio>(lerLocal<ConfigAudio>(CHAVE_AUDIO, AUDIO_PADRAO));
  const iniciadoRef = useRef(iniciado);
  iniciadoRef.current = iniciado;

  // cria/atualiza a música de fundo
  const aplicarAudio = useCallback((cfg: ConfigAudio) => {
    audioCfg.current = cfg;
    if (videoRef.current) videoRef.current.volume = Math.min(1, cfg.volumeVideo / 100);
    if (!iniciadoRef.current) return;
    if (!musica.current) {
      musica.current = new MusicaFundo(cfg);
      (window as unknown as { __mtvMusica?: MusicaFundo }).__mtvMusica = musica.current; // para diagnóstico
      musica.current.prepararArquivos().catch(() => {});
      musica.current.iniciar();
      if (pausadoRef.current) musica.current.pausar();
    } else {
      musica.current.atualizar(cfg);
      musica.current.prepararArquivos().catch(() => {});
    }
  }, []);

  // ---------- avançar para o próximo slide ----------
  const avancar = useCallback(() => {
    clearTimeout(timer.current);
    if (pausadoRef.current) return;
    // troca de versão sempre no fim de um slide
    if (pendente.current) {
      atual.current = pendente.current;
      pendente.current = null;
      indice.current = -1;
      setPublicado(atual.current);
    }
    const p = atual.current;
    if (!p || p.slides.length === 0) {
      setCamadas([]);
      return;
    }
    // pula slides cujo arquivo não carregou
    let tentativas = 0;
    let slide: SlidePublicado;
    do {
      indice.current = (indice.current + 1) % p.slides.length;
      slide = p.slides[indice.current];
      tentativas++;
    } while (!urls.has(slide.arquivo) && tentativas <= p.slides.length);
    const url = urls.get(slide.arquivo);
    if (!url) {
      timer.current = window.setTimeout(avancar, 3000);
      return;
    }
    // imagem: só troca depois de decodificada (evita tela preta em TVs lentas)
    if (slide.tipo === "imagem" && !decodificadas.has(url)) {
      const alvo = slide;
      decodificar(url).then(() => {
        if (pausadoRef.current) return;
        // volta um passo para o avancar() escolher o mesmo slide de novo, já pronto
        indice.current = (indice.current - 1 + p.slides.length) % p.slides.length;
        if (p.slides[(indice.current + 1) % p.slides.length] === alvo) avancar();
      });
      return;
    }
    if (slide.tipo !== "video") videoRef.current = null;
    if (slide.tipo === "video" && slide.comAudio) musica.current?.entrarVideo();
    else musica.current?.sairVideo();
    chave.current++;
    const nova = { chave: chave.current, slide, url };
    setCamadas((c) => [...c.slice(-1), nova]);
    window.setTimeout(() => setCamadas((c) => c.filter((x) => x.chave >= nova.chave)), TRANSICAO_MS + 100);
    // imagem: tempo fixo; vídeo: termina no "ended" (com limite de segurança)
    const ms = slide.tipo === "video" ? (slide.duracao + 15) * 1000 : slide.duracao * 1000;
    timer.current = window.setTimeout(avancar, Math.max(2000, ms));
    // já prepara a próxima imagem enquanto esta está na tela
    const prox = p.slides[(indice.current + 1) % p.slides.length];
    const urlProx = prox && urls.get(prox.arquivo);
    if (prox?.tipo === "imagem" && urlProx) decodificar(urlProx);
  }, []);

  const reiniciar = useCallback(() => {
    indice.current = -1;
    if (pausadoRef.current) musica.current?.retomar();
    pausadoRef.current = false;
    setPausado(false);
    avancar();
  }, [avancar]);

  const pausar = useCallback(() => {
    pausadoRef.current = true;
    setPausado(true);
    clearTimeout(timer.current);
    videoRef.current?.pause();
    musica.current?.pausar();
  }, []);

  const retomar = useCallback(() => {
    if (!pausadoRef.current) return;
    pausadoRef.current = false;
    setPausado(false);
    musica.current?.retomar();
    if (videoRef.current) {
      videoRef.current.play().catch(() => avancar());
      const restante = (videoRef.current.duration - videoRef.current.currentTime || 0) + 15;
      timer.current = window.setTimeout(avancar, restante * 1000);
    } else {
      avancar();
    }
  }, [avancar]);

  // ---------- recebe uma versão (nova ou a primeira) ----------
  const receberVersao = useCallback(
    async (p: Publicado | null) => {
      if (!p) {
        atual.current = null;
        setPublicado(null);
        setCamadas([]);
        return;
      }
      if (atual.current?.versao === p.versao && pronto) return;
      const ok = await prepararArquivos(p);
      if (!modoPrevia) gravarLocal(CHAVE_ULTIMO, p);
      if (!ok) setAviso("Alguns arquivos não carregaram. Tentando de novo…");
      else setAviso(null);
      if (!atual.current || !pronto) {
        atual.current = p;
        setPublicado(p);
        setPronto(true);
      } else {
        pendente.current = p; // entra no fim do slide atual
      }
      liberarNaoUsados(p);
    },
    [modoPrevia, pronto],
  );

  // ---------- comandos do painel ----------
  const executar = useCallback(
    (c: ComandoTv) => {
      if (ultimoSeq.current === null) {
        // primeira consulta depois de ligar: não repete comandos antigos
        ultimoSeq.current = c.seq;
        gravarLocal(CHAVE_SEQ, c.seq);
        return;
      }
      if (c.seq <= ultimoSeq.current) return;
      ultimoSeq.current = c.seq;
      gravarLocal(CHAVE_SEQ, c.seq);
      if (c.acao === "pausar") pausar();
      else if (c.acao === "retomar") retomar();
      else if (c.acao === "reiniciar") reiniciar();
      else if (c.acao === "recarregar") location.reload();
    },
    [pausar, retomar, reiniciar],
  );

  // ---------- consulta periódica ----------
  useEffect(() => {
    if (modoPrevia) {
      receberVersao(previa!);
      lerConfig().then((c) => aplicarAudio(c.audio)).catch(() => {});
      return;
    }
    let vivo = true;
    let t: number | undefined;
    async function consultar() {
      try {
        const p = atual.current;
        const e = await estadoTv({
          estado: !iniciado ? "aguardando início" : pausadoRef.current ? "pausado" : p?.slides.length ? "tocando" : "sem conteúdo",
          slide: indice.current + 1,
          total: p?.slides.length ?? 0,
          versao: p?.versao,
        });
        if (!vivo) return;
        setSemInternet(false);
        if (e.tipo === "aguardando") {
          setCodigo(e.codigo);
        } else {
          setCodigo(null);
          if ((e.publicado?.versao ?? null) !== (atual.current?.versao ?? null) || !pronto) await receberVersao(e.publicado);
          executar(e.comando);
          gravarLocal(CHAVE_AUDIO, e.audio);
          aplicarAudio(e.audio);
        }
      } catch {
        if (!vivo) return;
        setSemInternet(true);
        // sem internet: continua com a última versão guardada
        if (!pronto && atual.current) await receberVersao(atual.current);
      }
      if (vivo) t = window.setTimeout(consultar, INTERVALO_CONSULTA);
    }
    consultar();
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [modoPrevia, previa, iniciado, pronto, receberVersao, executar, aplicarAudio]);

  // começa a tocar quando estiver pronto e iniciado
  useEffect(() => {
    if (iniciado && pronto && camadas.length === 0 && !pausadoRef.current) avancar();
  }, [iniciado, pronto, avancar, camadas.length, publicado]);

  // liga a música assim que a apresentação começa (com a última config conhecida)
  useEffect(() => {
    if (iniciado) aplicarAudio(audioCfg.current);
  }, [iniciado, aplicarAudio]);

  // mantém a tela acordada enquanto toca
  useEffect(() => {
    if (!iniciado || modoPrevia) return;
    let trava: { release: () => Promise<void> } | null = null;
    const pedir = () =>
      (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof trava> } }).wakeLock
        ?.request("screen")
        .then((t) => (trava = t))
        .catch(() => {});
    pedir();
    const vis = () => document.visibilityState === "visible" && pedir();
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      trava?.release().catch(() => {});
    };
  }, [iniciado, modoPrevia]);

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      musica.current?.destruir();
      musica.current = null;
    },
    [],
  );

  // teclas: Esc fecha a prévia
  useEffect(() => {
    if (!modoPrevia) return;
    const f = (e: KeyboardEvent) => e.key === "Escape" && aoFechar?.();
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [modoPrevia, aoFechar]);

  function iniciar() {
    setIniciado(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }

  // ---------- telas ----------
  const ativa = camadas[camadas.length - 1];

  if (!modoPrevia && codigo) {
    return (
      <div className="tv tv-mensagem">
        <div className="tv-cartao">
          <p className="tv-rotulo">Código desta TV</p>
          <p className="tv-codigo">{codigo.slice(0, 3)} {codigo.slice(3)}</p>
          <p>No painel, abra <strong>TVs → Vincular TV</strong> e digite este código.</p>
        </div>
      </div>
    );
  }

  if (!iniciado) {
    return (
      <div className="tv tv-mensagem">
        <div className="tv-cartao">
          <p className="tv-titulo"><img src="carrinho.png" alt="" className="tv-logo" /> Nova Raposo TV</p>
          <p>{publicado ? `Apresentação: ${publicado.nome} (${publicado.slides.length} slides)` : "Nenhuma apresentação publicada ainda."}</p>
          <button className="tv-botao" autoFocus onClick={iniciar}>▶ Iniciar apresentação</button>
          <label className="tv-check">
            <input
              type="checkbox"
              checked={autoIniciar}
              onChange={(e) => {
                setAutoIniciar(e.target.checked);
                gravarLocal(CHAVE_AUTO, e.target.checked);
              }}
            />
            Iniciar sozinho quando abrir
          </label>
          {MODO === "demo" && <p className="tv-pequeno">Modo demonstração: mostra o que foi publicado neste navegador.</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={modoPrevia ? "tv tv-previa" : "tv"}>
      {camadas.map((c) => (
        <div key={c.chave} className={c === ativa ? "camada visivel" : "camada"}>
          {c.slide.tipo === "imagem" ? (
            <img src={c.url} alt="" className={c.slide.ajuste === "conter" ? "conter" : "cobrir"} />
          ) : (
            <video
              ref={(v) => {
                if (c === ativa) videoRef.current = v;
                if (v) v.volume = Math.min(1, audioCfg.current.volumeVideo / 100);
                if (v && !v.dataset.iniciado) {
                  v.dataset.iniciado = "1";
                  // se o navegador bloquear o som, toca mudo em vez de travar
                  v.play().catch(() => {
                    v.muted = true;
                    v.play().catch(() => avancar());
                  });
                }
              }}
              src={c.url}
              playsInline
              muted={!c.slide.comAudio}
              onEnded={() => c === ativa && avancar()}
              onError={() => c === ativa && avancar()}
            />
          )}
        </div>
      ))}
      {iniciado && pronto && !publicado?.slides.length && (
        <div className="tv-mensagem sobre"><div className="tv-cartao"><p>Nenhum slide para mostrar. Publique uma apresentação no painel.</p></div></div>
      )}
      {iniciado && !pronto && (
        <div className="tv-mensagem sobre"><div className="tv-cartao"><p>Carregando apresentação…</p></div></div>
      )}
      {!modoPrevia && <video className="acordado" src="acordado.mp4" muted loop autoPlay playsInline />}
      {pausado && <div className="tv-selo">⏸ Pausado</div>}
      {(aviso || semInternet) && !modoPrevia && <div className="tv-selo baixo">{semInternet ? "Sem internet: tocando a última versão salva" : aviso}</div>}
      {modoPrevia && (
        <div className="tv-previa-barra">
          <span>Pré-visualização · slide {indice.current + 1} de {publicado?.slides.length}</span>
          <button onClick={aoFechar}>Fechar ✕</button>
        </div>
      )}
    </div>
  );
}

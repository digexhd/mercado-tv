import { type FormEvent, useEffect, useRef, useState } from "react";
import { Icone } from "../ui/Icone";
import { apagarBlob, LIMITE_ARQUIVO, lerConfig, novoId, salvarBlob, salvarConfig } from "../data/api";
import { formatarDuracao, duracaoDoArquivo } from "../data/miniaturas";
import type { Config, ConfigAudio, Faixa } from "../data/types";
import { lerLinkYouTube } from "../player/musica";

export default function Musicas() {
  const [config, setConfig] = useState<Config | null>(null);
  const [salvo, setSalvo] = useState(true);
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [duracoes, setDuracoes] = useState<Record<string, number>>({});
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    lerConfig().then(setConfig);
  }, []);

  // salva automaticamente; a TV aplica em até ~5 s (não precisa publicar)
  function alterar(fn: (a: ConfigAudio) => ConfigAudio) {
    setConfig((c) => {
      if (!c) return c;
      const nova = { ...c, audio: fn(c.audio) };
      setSalvo(false);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(async () => {
        // relê para não apagar outras configurações mudadas em outra tela
        await salvarConfig({ audio: nova.audio });
        setSalvo(true);
      }, 500);
      return nova;
    });
  }

  async function enviarMp3(arqs: FileList | null) {
    if (!arqs?.length) return;
    const novas: Faixa[] = [];
    for (const arq of Array.from(arqs)) {
      if (arq.size > LIMITE_ARQUIVO) {
        setMsg({ ok: false, texto: `"${arq.name}" passa de ${Math.round(LIMITE_ARQUIVO / 1048576)} MB.` });
        continue;
      }
      setEnviando(`Enviando ${arq.name}…`);
      try {
        const arquivo = await salvarBlob(arq, "musicas");
        const f: Faixa = { id: novoId("f_"), tipo: "arquivo", nome: arq.name.replace(/\.\w+$/, ""), arquivo };
        const d = await duracaoDoArquivo(arq, "audio");
        setDuracoes((x) => ({ ...x, [f.id]: d }));
        novas.push(f);
      } catch (e) {
        setMsg({ ok: false, texto: `Erro ao enviar ${arq.name}: ${(e as Error).message}` });
      }
    }
    setEnviando(null);
    if (novas.length) alterar((a) => ({ ...a, faixas: [...a.faixas, ...novas] }));
  }

  async function adicionarLink(e: FormEvent) {
    e.preventDefault();
    const l = lerLinkYouTube(link);
    if (!l) {
      setMsg({ ok: false, texto: "Não reconheci esse link. Cole o endereço de um vídeo ou playlist do YouTube." });
      return;
    }
    let nome = l.listaId && !l.videoId ? "Playlist do YouTube" : "Vídeo do YouTube";
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(link.trim())}`);
      if (r.ok) nome = (await r.json()).title ?? nome;
    } catch {
      /* sem título: usa o padrão */
    }
    alterar((a) => ({
      ...a,
      faixas: [...a.faixas, { id: novoId("f_"), tipo: "youtube", nome, youtubeId: l.videoId, youtubeLista: l.listaId }],
    }));
    setLink("");
    setMsg({ ok: true, texto: `Adicionado: ${nome}` });
  }

  function mover(i: number, d: number) {
    alterar((a) => {
      const j = i + d;
      if (j < 0 || j >= a.faixas.length) return a;
      const f = [...a.faixas];
      [f[i], f[j]] = [f[j], f[i]];
      return { ...a, faixas: f };
    });
  }

  async function remover(f: Faixa) {
    if (confirmar !== f.id) {
      setConfirmar(f.id);
      return;
    }
    setConfirmar(null);
    alterar((a) => ({ ...a, faixas: a.faixas.filter((x) => x.id !== f.id) }));
    if (f.tipo === "arquivo" && f.arquivo) apagarBlob(f.arquivo).catch(() => {});
  }

  if (!config) return <div className="carregando">Carregando…</div>;
  const a = config.audio;

  const deslizante = (rotulo: string, valor: number, mudar: (v: number) => void, max = 100, passo = 1, sufixo = "%") => (
    <label className="campo">
      <span>{rotulo}: {valor}{sufixo}</span>
      <input type="range" min={0} max={max} step={passo} value={valor} onChange={(e) => mudar(parseFloat(e.target.value))} />
    </label>
  );

  return (
    <div>
      <header className="topo">
        <h1>Música de fundo</h1>
        <span className="estado-salvo">{salvo ? "Salvo ✓ · a TV atualiza sozinha" : "Salvando…"}</span>
      </header>

      <section className="bloco">
        <label className="interruptor">
          <input type="checkbox" checked={a.ativo} onChange={(e) => alterar((x) => ({ ...x, ativo: e.target.checked }))} />
          <span>Tocar música de fundo na TV</span>
        </label>
        <p className="dica">A música toca sem parar durante as promoções e imagens. Quando entra um vídeo com áudio, ela abaixa (ou pausa) e volta sozinha depois.</p>
      </section>

      <section className="bloco">
        <h2>Playlist</h2>
        {a.faixas.length === 0 ? (
          <p className="dica">Nenhuma música ainda. Envie MP3 ou cole um link do YouTube.</p>
        ) : (
          <div className="itens">
            {a.faixas.map((f, i) => (
              <div key={f.id} className="item-apres">
                <span className="num">{i + 1}</span>
                <div className="mini mini-video">{f.tipo === "youtube" ? <Icone nome="play" tam={20} /> : <Icone nome="musica" tam={20} />}</div>
                <div className="item-info">
                  <strong>{f.nome}</strong>
                  <span className="dica">
                    {f.tipo === "youtube" ? (f.youtubeLista && !f.youtubeId ? "Playlist do YouTube" : "YouTube") : "Arquivo de áudio"}
                    {duracoes[f.id] ? ` · ${formatarDuracao(duracoes[f.id])}` : ""}
                  </span>
                </div>
                <div className="item-acoes">
                  <button onClick={() => mover(i, -1)} disabled={i === 0} title="Subir"><Icone nome="subir" tam={15} /></button>
                  <button onClick={() => mover(i, 1)} disabled={i === a.faixas.length - 1} title="Descer"><Icone nome="descer" tam={15} /></button>
                  <button className={confirmar === f.id ? "perigo confirmar" : "perigo"} onClick={() => remover(f)} title="Remover">
                    {confirmar === f.id ? "?" : <Icone nome="lixo" tam={15} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <label className="upload">
          <input type="file" multiple accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,.mp3,.wav,.ogg,.m4a" onChange={(e) => enviarMp3(e.target.files)} />
          <Icone nome="enviar" tam={20} /> Enviar músicas (MP3, WAV, OGG)
        </label>
        {enviando && <p className="dica">{enviando}</p>}

        <form className="linha" onSubmit={adicionarLink}>
          <label className="campo">
            <span>Ou cole um link do YouTube (vídeo ou playlist)</span>
            <input id="yt-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." />
          </label>
          <button className="btn-sec alinhar-base" disabled={!link.trim()}>+ Adicionar</button>
        </form>
        {msg && <p className={msg.ok ? "dica sucesso" : "dica erro"}>{msg.texto}</p>}
        <p className="dica">O YouTube precisa de internet e alguns vídeos não permitem tocar fora do site deles; nesses casos a TV pula para a próxima música. MP3 enviados ficam guardados na TV e tocam mesmo sem internet.</p>

        <label className="interruptor">
          <input type="checkbox" checked={a.aleatorio} onChange={(e) => alterar((x) => ({ ...x, aleatorio: e.target.checked }))} />
          <span>Ordem aleatória</span>
        </label>
      </section>

      <section className="bloco">
        <h2>Volumes e transições</h2>
        {deslizante("Volume da música", a.volumeMusica, (v) => alterar((x) => ({ ...x, volumeMusica: v })))}
        {deslizante("Volume dos vídeos", a.volumeVideo, (v) => alterar((x) => ({ ...x, volumeVideo: v })))}
        <div className="campo">
          <span>Quando um vídeo com áudio começar, a música…</span>
          <div className="chips">
            <button className={a.duranteVideo === "abaixar" ? "chip ativo" : "chip"} onClick={() => alterar((x) => ({ ...x, duranteVideo: "abaixar" }))}>Abaixa o volume</button>
            <button className={a.duranteVideo === "pausar" ? "chip ativo" : "chip"} onClick={() => alterar((x) => ({ ...x, duranteVideo: "pausar" }))}>Pausa</button>
          </div>
        </div>
        {a.duranteVideo === "abaixar" &&
          deslizante("Volume da música durante o vídeo", a.volumeDuranteVideo, (v) => alterar((x) => ({ ...x, volumeDuranteVideo: Math.min(v, x.volumeMusica) })))}
        {deslizante("Tempo para abaixar (fade-out)", a.fadeOut, (v) => alterar((x) => ({ ...x, fadeOut: v })), 6, 0.5, " s")}
        {deslizante("Tempo para voltar (fade-in)", a.fadeIn, (v) => alterar((x) => ({ ...x, fadeIn: v })), 6, 0.5, " s")}
      </section>
    </div>
  );
}

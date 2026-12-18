import { useEffect, useRef, useState } from "react";
import { Icone } from "../ui/Icone";
import { useNavigate, useParams } from "react-router-dom";
import {
  LIMITE_ARQUIVO, lerApresentacao, lerConfig, listarMidias, listarPromocoes, novoId,
  publicarApresentacao, salvarApresentacao, salvarBlob, salvarConfig, salvarMidia,
} from "../data/api";
import { duracaoTotal, montarPublicado } from "../data/publicar";
import { duracaoDoArquivo, formatarDuracao, useArquivo } from "../data/miniaturas";
import { formatarPreco } from "../art/render";
import { otimizarImagem } from "../art/image";
import type { Apresentacao, ItemApresentacao, Midia, Promocao, Publicado } from "../data/types";
import { statusPublicacao } from "./Apresentacoes";
import Player from "../player/Player";

function Miniatura({ blobId, video }: { blobId: string | null | undefined; video?: boolean }) {
  const url = useArquivo(video ? null : blobId);
  if (video) return <div className="mini mini-video"><Icone nome="video" tam={22} /></div>;
  return <div className="mini">{url ? <img src={url} alt="" /> : null}</div>;
}

export default function ApresentacaoEditor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const [apres, setApres] = useState<Apresentacao | null>(null);
  const [promos, setPromos] = useState<Promocao[]>([]);
  const [midias, setMidias] = useState<Midia[]>([]);
  const [ativaId, setAtivaId] = useState<string | null>(null);
  const [seletor, setSeletor] = useState<null | "promocao" | "imagem" | "video">(null);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(true);
  const [publicando, setPublicando] = useState(false);
  const [previa, setPrevia] = useState<Publicado | null>(null);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    (async () => {
      const a = await lerApresentacao(id!);
      if (!a) return navegar("/apresentacoes");
      const [p, m, c] = await Promise.all([listarPromocoes(), listarMidias(), lerConfig()]);
      setApres(a);
      setPromos(p);
      setMidias(m);
      setAtivaId(c.apresentacaoAtiva);
    })();
  }, [id, navegar]);

  // salva automaticamente (rascunho) 0,6 s depois da última mudança
  function alterar(fn: (a: Apresentacao) => Apresentacao) {
    setApres((a) => {
      if (!a) return a;
      const nova = { ...fn(a), atualizadoEm: Date.now() };
      setSalvo(false);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(async () => {
        await salvarApresentacao(nova);
        setSalvo(true);
      }, 600);
      return nova;
    });
  }
  const mudarItem = (itemId: string, patch: Partial<ItemApresentacao>) =>
    alterar((a) => ({ ...a, itens: a.itens.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));
  const mover = (de: number, para: number) =>
    alterar((a) => {
      if (para < 0 || para >= a.itens.length) return a;
      const itens = [...a.itens];
      const [x] = itens.splice(de, 1);
      itens.splice(para, 0, x);
      return { ...a, itens };
    });
  const duplicar = (i: number) =>
    alterar((a) => {
      const itens = [...a.itens];
      itens.splice(i + 1, 0, { ...a.itens[i], id: novoId("i_") });
      return { ...a, itens };
    });
  const remover = (i: number) => alterar((a) => ({ ...a, itens: a.itens.filter((_, k) => k !== i) }));

  function adicionar(tipo: ItemApresentacao["tipo"], refIds: string[]) {
    const novos = refIds.map<ItemApresentacao>((refId) => ({
      id: novoId("i_"),
      tipo,
      refId,
      duracao: tipo === "promocao" ? promos.find((p) => p.id === refId)?.duracao ?? 10 : 8,
      comAudio: true,
      ajuste: "conter",
    }));
    alterar((a) => ({ ...a, itens: [...a.itens, ...novos] }));
    setSeletor(null);
    setSelecionados([]);
  }

  async function enviarArquivos(tipo: "imagem" | "video", arqs: FileList | null) {
    if (!arqs?.length) return;
    const ids: string[] = [];
    const novas: Midia[] = [];
    for (const arq of Array.from(arqs)) {
      if (arq.size > LIMITE_ARQUIVO) {
        setEnviando(`"${arq.name}" passa do limite de ${Math.round(LIMITE_ARQUIVO / 1048576)} MB. Comprima o vídeo antes de enviar.`);
        return;
      }
      setEnviando(`Enviando ${arq.name}…`);
      try {
        // fotos: endireita (celular em pé) e reduz para o tamanho da TV
        const conteudo = tipo === "imagem" ? await otimizarImagem(arq) : arq;
        const blobId = await salvarBlob(conteudo, tipo === "video" ? "videos" : "imagens");
        const m: Midia = {
          id: novoId("m_"), tipo, nome: arq.name.replace(/\.\w+$/, ""), blobId,
          duracao: tipo === "video" ? await duracaoDoArquivo(arq, "video") : null,
          bytes: arq.size, criadoEm: Date.now(),
        };
        await salvarMidia(m);
        novas.push(m);
        ids.push(m.id);
      } catch (e) {
        setEnviando(`Erro ao enviar ${arq.name}: ${(e as Error).message}`);
        return;
      }
    }
    setMidias((l) => [...novas, ...l]);
    setEnviando(null);
    adicionar(tipo, ids);
  }

  async function publicar() {
    if (!apres) return;
    setPublicando(true);
    clearTimeout(timer.current);
    const nova = await publicarApresentacao(apres);
    if (!ativaId) {
      await salvarConfig({ apresentacaoAtiva: nova.id });
      setAtivaId(nova.id);
    }
    setApres(nova);
    setSalvo(true);
    setPublicando(false);
  }

  if (!apres) return <div className="carregando">Carregando…</div>;
  const st = statusPublicacao(apres);
  const opcoesSeletor =
    seletor === "promocao"
      ? promos.map((p) => ({ id: p.id, nome: p.nome, sub: formatarPreco(p.preco).texto, blob: p.artBlobId, video: false }))
      : midias.filter((m) => m.tipo === seletor).map((m) => ({
          id: m.id, nome: m.nome, sub: m.duracao ? formatarDuracao(m.duracao) : "", blob: m.blobId, video: m.tipo === "video",
        }));

  return (
    <div>
      <header className="topo">
        <button className="btn-voltar" onClick={() => navegar("/apresentacoes")}><Icone nome="voltar" tam={16} /> Voltar</button>
        <input className="titulo-editavel" value={apres.nome} onChange={(e) => alterar((a) => ({ ...a, nome: e.target.value }))} aria-label="Nome da apresentação" />
        <span className="estado-salvo">{salvo ? "Salvo ✓" : "Salvando…"}</span>
      </header>

      <div className="barra-publicar">
        <div>
          <em className={`selo ${st.classe}`}>{st.texto}</em>
          {ativaId === apres.id && <em className="selo azul">Na TV</em>}
          <span className="dica">
            {apres.itens.length} slides · {formatarDuracao(duracaoTotal(apres, midias))} por volta
          </span>
        </div>
        <div className="barra-botoes">
          <button className="btn-sec" disabled={!apres.itens.length} onClick={() => setPrevia(montarPublicado(apres, promos, midias))}><Icone nome="play" tam={14} /> Visualizar</button>
          <button className="btn-principal" disabled={publicando || !apres.itens.length} onClick={publicar}>
            {publicando ? "Publicando…" : <><Icone nome="transmitir" tam={16} /> Publicar na TV</>}
          </button>
        </div>
      </div>

      <div className="itens">
        {apres.itens.length === 0 && (
          <div className="vazio pequeno">
            <p>Adicione promoções, imagens ou vídeos. Eles tocam nesta ordem e depois recomeçam.</p>
          </div>
        )}
        {apres.itens.map((it, i) => {
          const promo = it.tipo === "promocao" ? promos.find((p) => p.id === it.refId) : undefined;
          const midia = it.tipo !== "promocao" ? midias.find((m) => m.id === it.refId) : undefined;
          const nome = promo?.nome ?? midia?.nome ?? "(apagado)";
          const faltando = !promo && !midia;
          return (
            <div
              key={it.id}
              className={`item-apres ${arrastando === i ? "arrastando" : ""} ${faltando ? "faltando" : ""}`}
              draggable
              onDragStart={() => setArrastando(i)}
              onDragOver={(e) => {
                e.preventDefault();
                if (arrastando !== null && arrastando !== i) {
                  mover(arrastando, i);
                  setArrastando(i);
                }
              }}
              onDragEnd={() => setArrastando(null)}
            >
              <span className="alca" title="Arraste para mudar a ordem">⋮⋮</span>
              <span className="num">{i + 1}</span>
              <Miniatura blobId={promo?.artBlobId ?? midia?.blobId} video={it.tipo === "video"} />
              <div className="item-info">
                <strong>{nome}</strong>
                <span className="dica">{it.tipo === "promocao" ? "Promoção" : it.tipo === "imagem" ? "Imagem" : "Vídeo"}</span>
              </div>
              <div className="item-config">
                {it.tipo === "video" ? (
                  <>
                    <span className="dica">{formatarDuracao(midia?.duracao ?? 0)}</span>
                    <label className="mini-check">
                      <input type="checkbox" checked={it.comAudio} onChange={(e) => mudarItem(it.id, { comAudio: e.target.checked })} />
                      com áudio
                    </label>
                  </>
                ) : (
                  <>
                    <label className="dur">
                      <input type="number" min={2} max={300} value={it.duracao} onChange={(e) => mudarItem(it.id, { duracao: Math.max(2, parseInt(e.target.value) || 10) })} />
                      s
                    </label>
                    {it.tipo === "imagem" && (
                      <select value={it.ajuste} onChange={(e) => mudarItem(it.id, { ajuste: e.target.value as "cobrir" | "conter" })}>
                        <option value="conter">Imagem inteira</option>
                        <option value="cobrir">Preencher (corta bordas)</option>
                      </select>
                    )}
                  </>
                )}
              </div>
              <div className="item-acoes">
                <button onClick={() => mover(i, i - 1)} disabled={i === 0} title="Subir"><Icone nome="subir" tam={15} /></button>
                <button onClick={() => mover(i, i + 1)} disabled={i === apres.itens.length - 1} title="Descer"><Icone nome="descer" tam={15} /></button>
                <button onClick={() => duplicar(i)} title="Duplicar"><Icone nome="copiar" tam={15} /></button>
                <button className="perigo" onClick={() => remover(i)} title="Remover"><Icone nome="lixo" tam={15} /></button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="adicionar">
        <button className="btn-sec" onClick={() => setSeletor("promocao")}><Icone nome="etiqueta" tam={16} /> Promoção</button>
        <button className="btn-sec" onClick={() => setSeletor("imagem")}><Icone nome="foto" tam={16} /> Imagem</button>
        <button className="btn-sec" onClick={() => setSeletor("video")}><Icone nome="video" tam={16} /> Vídeo</button>
      </div>
      {enviando && <p className="dica">{enviando}</p>}

      {seletor && (
        <div className="modal-fundo" onClick={() => setSeletor(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <header className="modal-topo">
              <h2>{seletor === "promocao" ? "Escolher promoções" : seletor === "imagem" ? "Escolher imagens" : "Escolher vídeos"}</h2>
              <button className="btn-voltar" onClick={() => setSeletor(null)}><Icone nome="fechar" tam={16} /> Fechar</button>
            </header>
            {seletor !== "promocao" && (
              <label className="upload">
                <input type="file" multiple accept={seletor === "imagem" ? "image/png,image/jpeg,image/webp" : "video/mp4,video/webm"} onChange={(e) => enviarArquivos(seletor, e.target.files)} />
                <Icone nome="enviar" tam={20} /> {seletor === "imagem" ? "Enviar imagens novas (JPG, PNG, WebP)" : "Enviar vídeos novos (MP4)"}
              </label>
            )}
            {opcoesSeletor.length === 0 ? (
              <p className="dica">
                {seletor === "promocao" ? "Nenhuma promoção criada ainda. Crie em Promoções." : "Nada enviado ainda. Use o botão acima."}
              </p>
            ) : (
              <div className="grade-escolha">
                {opcoesSeletor.map((o) => {
                  const marcado = selecionados.includes(o.id);
                  return (
                    <button key={o.id} className={marcado ? "escolha marcado" : "escolha"} onClick={() => setSelecionados((s) => (marcado ? s.filter((x) => x !== o.id) : [...s, o.id]))}>
                      <Miniatura blobId={o.blob} video={o.video} />
                      <strong>{o.nome}</strong>
                      <span className="dica">{o.sub}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <button className="btn-principal" disabled={!selecionados.length} onClick={() => adicionar(seletor, selecionados)}>
              Adicionar {selecionados.length || ""} à apresentação
            </button>
          </div>
        </div>
      )}

      {previa && <Player previa={previa} aoFechar={() => setPrevia(null)} />}
    </div>
  );
}

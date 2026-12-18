import { useEffect, useState } from "react";
import { Icone } from "../ui/Icone";
import { useNavigate } from "react-router-dom";
import {
  apagarApresentacao, lerConfig, listarApresentacoes, listarMidias, novoId, salvarApresentacao, salvarConfig,
} from "../data/api";
import { duracaoTotal } from "../data/publicar";
import { formatarDuracao } from "../data/miniaturas";
import type { Apresentacao, Config, Midia } from "../data/types";

export function statusPublicacao(a: Apresentacao) {
  if (!a.publicadoEm) return { texto: "Nunca publicada", classe: "cinza" };
  if (a.atualizadoEm > a.publicadoEm) return { texto: "Alterações não publicadas", classe: "amarelo" };
  return { texto: "Publicada", classe: "verde" };
}

export default function Apresentacoes() {
  const [lista, setLista] = useState<Apresentacao[] | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [midias, setMidias] = useState<Midia[]>([]);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const navegar = useNavigate();

  async function recarregar() {
    const [l, c, m] = await Promise.all([listarApresentacoes(), lerConfig(), listarMidias()]);
    setLista(l);
    setConfig(c);
    setMidias(m);
  }
  useEffect(() => {
    recarregar();
  }, []);

  async function nova() {
    const agora = Date.now();
    const a: Apresentacao = {
      id: novoId("a_"),
      nome: `Apresentação ${(lista?.length ?? 0) + 1}`,
      itens: [],
      criadoEm: agora,
      atualizadoEm: agora,
      publicadoEm: null,
    };
    await salvarApresentacao(a);
    if (config && !config.apresentacaoAtiva) await salvarConfig({ apresentacaoAtiva: a.id });
    navegar(`/apresentacao/${a.id}`);
  }

  async function ativar(a: Apresentacao) {
    if (!config) return;
    await salvarConfig({ apresentacaoAtiva: a.id });
    recarregar();
  }

  async function apagar(a: Apresentacao) {
    if (confirmar !== a.id) {
      setConfirmar(a.id);
      return;
    }
    await apagarApresentacao(a);
    if (config?.apresentacaoAtiva === a.id) await salvarConfig({ apresentacaoAtiva: null });
    setConfirmar(null);
    recarregar();
  }

  return (
    <div>
      <header className="topo">
        <h1>Apresentações</h1>
        <button className="btn-principal" onClick={nova}>+ Nova apresentação</button>
      </header>

      {lista === null ? (
        <div className="carregando">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="vazio">
          <p className="vazio-icone"><Icone nome="slides" tam={34} /></p>
          <h2>Nenhuma apresentação ainda</h2>
          <p>Uma apresentação é a sequência de promoções, imagens e vídeos que a TV repete sem parar.</p>
          <button className="btn-principal" onClick={nova}>+ Criar apresentação</button>
        </div>
      ) : (
        <div className="lista-apres">
          {lista.map((a) => {
            const st = statusPublicacao(a);
            const ativa = config?.apresentacaoAtiva === a.id;
            return (
              <article key={a.id} className={ativa ? "apres ativa" : "apres"}>
                <button className="apres-corpo" onClick={() => navegar(`/apresentacao/${a.id}`)}>
                  <strong>{a.nome}</strong>
                  <span>
                    {a.itens.length} {a.itens.length === 1 ? "slide" : "slides"} · {formatarDuracao(duracaoTotal(a, midias))} por volta
                  </span>
                  <span className="selos">
                    {ativa && <em className="selo azul">Na TV</em>}
                    <em className={`selo ${st.classe}`}>{st.texto}</em>
                  </span>
                </button>
                <div className="apres-acoes">
                  {!ativa && <button onClick={() => ativar(a)}><Icone nome="tv" tam={15} /> Usar na TV</button>}
                  <button onClick={() => navegar(`/apresentacao/${a.id}`)}><Icone nome="editar" tam={15} /> Editar</button>
                  <button className={confirmar === a.id ? "perigo confirmar" : "perigo"} onClick={() => apagar(a)}>
                    {confirmar === a.id ? "Apagar?" : <Icone nome="lixo" tam={15} />}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

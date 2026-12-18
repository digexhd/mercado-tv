import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { lerConfig, listarApresentacoes, listarEncartes, listarPromocoes, listarTvs } from "../data/api";
import type { Apresentacao, Config, Encarte, Promocao, Tv } from "../data/types";
import { formatarPreco } from "../art/render";
import { useArquivo } from "../data/miniaturas";
import { textoValidade } from "../art/encarte";
import { Icone } from "../ui/Icone";
import { statusPublicacao } from "./Apresentacoes";

const ONLINE_MS = 20000;

function Arte({ id }: { id: string | null }) {
  const url = useArquivo(id);
  return url ? <img src={url} alt="" /> : <span />;
}

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default function Inicio() {
  const [d, setD] = useState<{ promos: Promocao[]; apres: Apresentacao[]; tvs: Tv[]; enc: Encarte[]; config: Config } | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const navegar = useNavigate();

  useEffect(() => {
    const carregar = async () => {
      const [promos, apres, tvs, enc, config] = await Promise.all([listarPromocoes(), listarApresentacoes(), listarTvs(), listarEncartes(), lerConfig()]);
      setD({ promos, apres, tvs, enc, config });
      setAgora(Date.now());
    };
    carregar();
    const i = setInterval(carregar, 10000);
    return () => clearInterval(i);
  }, []);

  if (!d) return <div className="carregando">Carregando…</div>;
  const ativa = d.apres.find((a) => a.id === d.config.apresentacaoAtiva);
  const online = d.tvs.filter((t) => agora - t.vistoEm < ONLINE_MS);
  const st = ativa ? statusPublicacao(ativa) : null;
  const ultimoEnc = d.enc[0];

  const cards = [
    { cor: "laranja", icone: "etiqueta", valor: d.promos.length, rotulo: "Promoções criadas", extra: "", to: "/promocoes" },
    { cor: "escuro", icone: "tv", valor: `${online.length}/${d.tvs.length}`, rotulo: "TVs online agora", extra: online.length ? "● ao vivo" : "", to: "/tvs" },
    { cor: "escuro", icone: "slides", valor: ativa?.itens.length ?? 0, rotulo: ativa ? `Slides em "${ativa.nome}"` : "Nenhuma apresentação na TV", extra: "", to: ativa ? `/apresentacao/${ativa.id}` : "/apresentacoes" },
    { cor: "escuro", icone: "encarte", valor: d.enc.length, rotulo: "Encartes", extra: "", to: "/encartes" },
  ];

  return (
    <div className="inicio">
      <header className="topo">
        <div>
          <h1>{saudacao()}!</h1>
          <p className="subtitulo">Veja o que está passando e crie as ofertas da semana.</p>
        </div>
      </header>

      <div className="cards-resumo">
        {cards.map((c) => (
          <button key={c.rotulo} className={`card-resumo ${c.cor}`} onClick={() => navegar(c.to)}>
            <span className="resumo-icone"><Icone nome={c.icone} tam={20} /></span>
            <span className="resumo-valor">{c.valor}</span>
            <span className="resumo-rotulo">{c.rotulo}</span>
            {c.extra && <span className="resumo-extra">{c.extra}</span>}
          </button>
        ))}
      </div>

      <div className="grade-inicio">
        <section className="bloco">
          <div className="bloco-topo">
            <h2>Ações rápidas</h2>
          </div>
          <div className="acoes-rapidas">
            <Link to="/promocao/nova" className="acao">
              <span className="acao-icone laranja"><Icone nome="etiqueta" /></span>
              <div><strong>Nova promoção</strong><small>Nome, preço e foto: a arte sai pronta</small></div>
            </Link>
            <Link to="/encartes" className="acao">
              <span className="acao-icone"><Icone nome="encarte" /></span>
              <div><strong>Encarte da semana</strong><small>Arte para o feed e o story</small></div>
            </Link>
            <Link to={ativa ? `/apresentacao/${ativa.id}` : "/apresentacoes"} className="acao">
              <span className="acao-icone"><Icone nome="transmitir" /></span>
              <div><strong>Atualizar a TV</strong><small>Adicionar slides e publicar</small></div>
            </Link>
            <Link to="/musicas" className="acao">
              <span className="acao-icone"><Icone nome="musica" /></span>
              <div><strong>Música de fundo</strong><small>{d.config.audio.ativo ? `${d.config.audio.faixas.length} música(s) na playlist` : "Desligada"}</small></div>
            </Link>
          </div>
        </section>

        <section className="bloco">
          <div className="bloco-topo">
            <h2>Na TV agora</h2>
            <Link to="/tvs" className="link">Ver TVs</Link>
          </div>
          {ativa ? (
            <div className="na-tv">
              <div>
                <strong>{ativa.nome}</strong>
                <span className="dica">{ativa.itens.length} slides</span>
              </div>
              {st && <em className={`selo ${st.classe}`}>{st.texto}</em>}
            </div>
          ) : (
            <p className="dica">Nenhuma apresentação escolhida ainda.</p>
          )}
          <div className="lista-tvs">
            {d.tvs.length === 0 && <p className="dica">Nenhuma TV vinculada. Abra o player na TV e vincule pelo código.</p>}
            {d.tvs.map((t) => {
              const on = agora - t.vistoEm < ONLINE_MS;
              return (
                <div key={t.id} className="linha-tv">
                  <span className={on ? "bolinha on" : "bolinha"} />
                  <strong>{t.nome}</strong>
                  <span className="dica">
                    {on ? `${t.info.estado ?? "online"}${t.info.total ? ` · ${t.info.slide}/${t.info.total}` : ""}` : "offline"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="bloco">
        <div className="bloco-topo">
          <h2>Promoções recentes</h2>
          <Link to="/promocoes" className="link">Ver todas</Link>
        </div>
        {d.promos.length === 0 ? (
          <p className="dica">Nenhuma promoção ainda. <Link to="/promocao/nova" className="link">Criar a primeira</Link></p>
        ) : (
          <div className="recentes">
            {d.promos.slice(0, 4).map((p) => (
              <Link key={p.id} to={`/promocao/${p.id}`} className="recente">
                <div className="recente-img"><Arte id={p.artBlobId} /></div>
                <strong>{p.nome}</strong>
                <span>{formatarPreco(p.preco).texto}</span>
              </Link>
            ))}
          </div>
        )}
        {ultimoEnc && (
          <p className="dica" style={{ marginTop: 12 }}>
            Último encarte: <Link to={`/encarte/${ultimoEnc.id}`} className="link">{ultimoEnc.titulo}</Link>{" "}
            {textoValidade(ultimoEnc.validadeDe, ultimoEnc.validadeAte).toLowerCase()}
          </p>
        )}
      </section>
    </div>
  );
}

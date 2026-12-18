import { useEffect, useState } from "react";
import { Icone } from "../ui/Icone";
import { useNavigate } from "react-router-dom";
import { apagarEncarte, listarEncartes, novoId, salvarEncarte } from "../data/api";
import type { Encarte } from "../data/types";
import { temaPorId, textoValidade } from "../art/encarte";

const hojeISO = (dias = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function Encartes() {
  const [lista, setLista] = useState<Encarte[] | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const navegar = useNavigate();

  const recarregar = () => listarEncartes().then(setLista);
  useEffect(() => {
    recarregar();
  }, []);

  async function novo() {
    const agora = Date.now();
    const e: Encarte = {
      id: novoId("e_"), titulo: "PROMOÇÕES DA SEMANA", tema: "classico", fundoId: null, estilo: "cartoes",
      validadeDe: hojeISO(), validadeAte: hojeISO(6), itens: [], criadoEm: agora, atualizadoEm: agora,
    };
    await salvarEncarte(e);
    navegar(`/encarte/${e.id}`);
  }

  async function duplicar(e: Encarte) {
    const agora = Date.now();
    const c: Encarte = { ...e, id: novoId("e_"), itens: e.itens.map((i) => ({ ...i, id: novoId("i_") })), criadoEm: agora, atualizadoEm: agora };
    await salvarEncarte(c);
    navegar(`/encarte/${c.id}`);
  }

  async function apagar(e: Encarte) {
    if (confirmar !== e.id) {
      setConfirmar(e.id);
      return;
    }
    await apagarEncarte(e);
    setConfirmar(null);
    recarregar();
  }

  return (
    <div>
      <header className="topo">
        <h1>Encarte</h1>
        <button className="btn-principal" onClick={novo}>+ Novo encarte</button>
      </header>
      <p className="dica" style={{ marginTop: -10, marginBottom: 18 }}>
        A arte com as ofertas da semana, pronta para postar no feed e no story do Instagram. <em className="selo azul">beta</em>
      </p>

      {lista === null ? (
        <div className="carregando">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="vazio">
          <p className="vazio-icone"><Icone nome="encarte" tam={34} /></p>
          <h2>Nenhum encarte ainda</h2>
          <p>Escolha os produtos, o título e a validade. A arte fica pronta para baixar.</p>
          <button className="btn-principal" onClick={novo}>+ Criar primeiro encarte</button>
        </div>
      ) : (
        <div className="lista-apres">
          {lista.map((e) => {
            const t = temaPorId(e.tema);
            return (
              <article key={e.id} className="apres">
                <span className="cor-tema" style={{ background: `linear-gradient(135deg, ${t.fundo[1]} 55%, ${t.faixa} 55%)` }} />
                <button className="apres-corpo" onClick={() => navegar(`/encarte/${e.id}`)}>
                  <strong>{e.titulo || "Encarte"}</strong>
                  <span>
                    {e.itens.length} produtos · {t.nome} · {textoValidade(e.validadeDe, e.validadeAte).toLowerCase() || "sem validade"}
                  </span>
                </button>
                <div className="apres-acoes">
                  <button onClick={() => navegar(`/encarte/${e.id}`)}><Icone nome="editar" tam={15} /> Abrir</button>
                  <button onClick={() => duplicar(e)}><Icone nome="copiar" tam={15} /> Duplicar</button>
                  <button className={confirmar === e.id ? "perigo confirmar" : "perigo"} onClick={() => apagar(e)}>
                    {confirmar === e.id ? "Apagar?" : <Icone nome="lixo" tam={15} />}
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

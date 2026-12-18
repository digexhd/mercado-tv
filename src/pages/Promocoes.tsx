import { useEffect, useState } from "react";
import { Icone } from "../ui/Icone";
import { Link, useNavigate } from "react-router-dom";
import { formatarPreco } from "../art/render";
import { apagarPromocao, lerBlob, listarPromocoes, novoId, salvarBlob, salvarPromocao } from "../data/api";
import type { Promocao } from "../data/types";

export default function Promocoes() {
  const [lista, setLista] = useState<Promocao[] | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [miniaturas, setMiniaturas] = useState<Record<string, string>>({});
  const navegar = useNavigate();

  async function recarregar() {
    const l = await listarPromocoes();
    const urls: Record<string, string> = {};
    for (const p of l) {
      if (!p.artBlobId) continue;
      const b = await lerBlob(p.artBlobId);
      if (b) urls[p.id] = URL.createObjectURL(b);
    }
    setMiniaturas((antigas) => {
      Object.values(antigas).forEach((u) => URL.revokeObjectURL(u));
      return urls;
    });
    setLista(l);
  }

  useEffect(() => {
    recarregar();
  }, []);

  async function duplicar(p: Promocao) {
    // copia também os arquivos, para que apagar uma não afete a outra
    const copiar = async (id: string | null) => {
      if (!id) return null;
      const b = await lerBlob(id);
      return b ? salvarBlob(b, "artes") : null;
    };
    const agora = Date.now();
    await salvarPromocao({
      ...p,
      id: novoId("p_"),
      nome: p.nome + " (cópia)",
      produtoBlobId: await copiar(p.produtoBlobId),
      artBlobId: await copiar(p.artBlobId),
      criadoEm: agora,
      atualizadoEm: agora,
    });
    recarregar();
  }

  async function apagar(p: Promocao) {
    if (confirmar !== p.id) {
      setConfirmar(p.id);
      setTimeout(() => setConfirmar((c) => (c === p.id ? null : c)), 4000);
      return;
    }
    setConfirmar(null);
    await apagarPromocao(p);
    recarregar();
  }

  return (
    <div>
      <header className="topo">
        <h1>Promoções</h1>
        <Link to="/promocao/nova" className="btn-principal">+ Nova promoção</Link>
      </header>

      {lista === null ? (
        <div className="carregando">Carregando…</div>
      ) : lista.length === 0 ? (
        <div className="vazio">
          <p className="vazio-icone"><Icone nome="etiqueta" tam={34} /></p>
          <h2>Nenhuma promoção ainda</h2>
          <p>Crie a primeira: é só digitar o nome, o preço e enviar a foto do produto.</p>
          <Link to="/promocao/nova" className="btn-principal">+ Criar primeira promoção</Link>
        </div>
      ) : (
        <div className="grade-cards">
          {lista.map((p) => (
            <article key={p.id} className="card">
              <button className="card-img" onClick={() => navegar(`/promocao/${p.id}`)}>
                {miniaturas[p.id] ? <img src={miniaturas[p.id]} alt={p.nome} /> : <span>sem arte</span>}
              </button>
              <div className="card-info">
                <strong>{p.nome}</strong>
                <span>
                  {formatarPreco(p.preco).texto}
                  {p.unidade && `/${p.unidade}`} · {p.duracao}s
                </span>
              </div>
              <div className="card-acoes">
                <button onClick={() => navegar(`/promocao/${p.id}`)}><Icone nome="editar" tam={15} /> Editar</button>
                <button onClick={() => duplicar(p)}><Icone nome="copiar" tam={15} /> Duplicar</button>
                <button className={confirmar === p.id ? "perigo confirmar" : "perigo"} onClick={() => apagar(p)}>{confirmar === p.id ? "Apagar?" : <Icone nome="lixo" tam={15} />}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

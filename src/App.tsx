import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Promocoes from "./pages/Promocoes";
import PromoEditor from "./pages/PromoEditor";
import Fundos from "./pages/Fundos";
import Apresentacoes from "./pages/Apresentacoes";
import ApresentacaoEditor from "./pages/ApresentacaoEditor";
import Tvs from "./pages/Tvs";
import Login from "./pages/Login";
import Musicas from "./pages/Musicas";
import Encartes from "./pages/Encartes";
import EncarteEditor from "./pages/EncarteEditor";
import Player from "./player/Player";
import { aoMudarSessao, MODO, sair, usuarioAtual } from "./data/api";

const ITENS: { to: string; rotulo: string; curto?: string; icone: string; fim?: boolean; embreve?: boolean }[] = [
  { to: "/", rotulo: "Promoções", icone: "🏷️", fim: true },
  { to: "/apresentacoes", rotulo: "Apresentações", curto: "Slides", icone: "🎞️" },
  { to: "/tvs", rotulo: "TVs", icone: "📺" },
  { to: "/encartes", rotulo: "Instagram", icone: "📱" },
  { to: "/fundos", rotulo: "Fundos e logo", curto: "Fundos", icone: "🎨" },
  { to: "/musicas", rotulo: "Músicas", icone: "🎵" },
];

export default function App() {
  const local = useLocation();
  const [usuario, setUsuario] = useState<{ email: string } | null | undefined>(undefined);

  useEffect(() => {
    const atualizar = () => usuarioAtual().then(setUsuario);
    atualizar();
    return aoMudarSessao(atualizar);
  }, []);

  // A tela da TV não usa login nem menu
  if (local.pathname === "/player") return <Player />;

  if (usuario === undefined) return <div className="carregando">Carregando…</div>;
  if (!usuario) return <Login />;

  return (
    <div className="app">
      <aside className="menu">
        <div className="marca">
          <span className="marca-icone">📺</span>
          <div>
            <strong>Mercado TV</strong>
            <small>Painel</small>
          </div>
        </div>
        <nav>
          {ITENS.map((i) =>
            i.embreve ? (
              <span key={i.to} className="item desativado" title="Em breve">
                <span>{i.icone}</span> {i.rotulo} <em>em breve</em>
              </span>
            ) : (
              <NavLink key={i.to} to={i.to} end={i.fim} className="item">
                <span>{i.icone}</span> <b className="rot-longo">{i.rotulo}</b>
                <b className="rot-curto">{i.curto ?? i.rotulo}</b>
              </NavLink>
            ),
          )}
        </nav>
        {MODO === "demo" ? (
          <p className="aviso-demo">Modo demonstração: os dados ficam salvos só neste navegador.</p>
        ) : (
          <div className="aviso-demo">
            Conectado como <strong>{usuario.email}</strong>
            <button className="link" onClick={() => sair()}>Sair</button>
          </div>
        )}
      </aside>
      <main className="conteudo">
        <Routes>
          <Route path="/" element={<Promocoes />} />
          <Route path="/promocao/nova" element={<PromoEditor />} />
          <Route path="/promocao/:id" element={<PromoEditor />} />
          <Route path="/apresentacoes" element={<Apresentacoes />} />
          <Route path="/apresentacao/:id" element={<ApresentacaoEditor />} />
          <Route path="/tvs" element={<Tvs />} />
          <Route path="/fundos" element={<Fundos />} />
          <Route path="/musicas" element={<Musicas />} />
          <Route path="/encartes" element={<Encartes />} />
          <Route path="/encarte/:id" element={<EncarteEditor />} />
          <Route path="*" element={<Promocoes />} />
        </Routes>
      </main>
    </div>
  );
}

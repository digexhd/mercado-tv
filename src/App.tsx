import { useEffect, useState } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Inicio from "./pages/Inicio";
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
import { Icone } from "./ui/Icone";
import { NOME_SISTEMA } from "./ui/marca";

const ITENS: { to: string; rotulo: string; icone: string; fim?: boolean; grupo?: string; celular?: boolean }[] = [
  { to: "/", rotulo: "Início", icone: "inicio", fim: true, celular: true },
  { to: "/promocoes", rotulo: "Promoções", icone: "etiqueta", celular: true },
  { to: "/apresentacoes", rotulo: "Apresentações", icone: "slides", celular: true },
  { to: "/tvs", rotulo: "TVs", icone: "tv", celular: true },
  { to: "/encartes", rotulo: "Encarte", icone: "encarte", grupo: "Divulgação", celular: true },
  { to: "/fundos", rotulo: "Fundos e logo", icone: "paleta", grupo: "Personalizar" },
  { to: "/musicas", rotulo: "Músicas", icone: "musica" },
];

// páginas de edição contam como parte da seção (ex.: /promocao/123 → Promoções)
function ativoPorSubrota(to: string, p: string) {
  return (to === "/promocoes" && p.startsWith("/promocao/")) || (to === "/apresentacoes" && p.startsWith("/apresentacao/")) || (to === "/encartes" && p.startsWith("/encarte/"));
}

// título da página na barra de cima, a partir do endereço
function tituloDaRota(p: string): [string, string?] {
  if (p.startsWith("/promocao/")) return ["Promoções", p.endsWith("nova") ? "Nova promoção" : "Editar promoção"];
  if (p.startsWith("/apresentacao/")) return ["Apresentações", "Editar"];
  if (p.startsWith("/encarte/")) return ["Encarte", "Editar"];
  const i = ITENS.find((x) => (x.fim ? p === x.to : p.startsWith(x.to)));
  return [i?.rotulo ?? "Início"];
}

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

  if (usuario === undefined)
    return (
      <div className="carregando tela-cheia">
        <img src="carrinho.png" alt="" className="carregando-logo" />
      </div>
    );
  if (!usuario || (import.meta.env.DEV && location.search.includes("login"))) return <Login />;

  const [secao, pagina] = tituloDaRota(local.pathname);

  return (
    <div className="app">
      <aside className="menu">
        <div className="marca">
          <span className="marca-logo"><img src="carrinho.png" alt="" /></span>
          <div>
            <strong>{NOME_SISTEMA}</strong>
            <small>Painel de ofertas</small>
          </div>
        </div>
        <nav>
          {ITENS.map((i) => (
            <div key={i.to} className={i.celular ? "nav-bloco" : "nav-bloco so-pc"}>
              {i.grupo && <p className="nav-grupo">{i.grupo}</p>}
              <NavLink to={i.to} end={i.fim} className={({ isActive }) => (isActive || ativoPorSubrota(i.to, local.pathname) ? "item active" : "item")}>
                <span className="item-icone"><Icone nome={i.icone} tam={16} /></span>
                <b>{i.rotulo}</b>
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="menu-rodape">
          {MODO === "demo" ? (
            <p className="aviso-demo">Modo demonstração: os dados ficam salvos só neste navegador.</p>
          ) : (
            <div className="usuario">
              <span className="avatar">{usuario.email.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{usuario.email}</strong>
                <small>Conectado</small>
              </div>
              <button className="btn-icone" onClick={() => sair()} title="Sair" aria-label="Sair">
                <Icone nome="sair" />
              </button>
            </div>
          )}
        </div>
      </aside>

      <main className="conteudo">
        <div className="barra-topo">
          <p className="trilha">
            {NOME_SISTEMA} <span>/</span> <strong>{secao}</strong>
            {pagina && (
              <>
                {" "}
                <span>/</span> {pagina}
              </>
            )}
          </p>
          <div className="barra-topo-acoes">
            <NavLink to="/fundos" className="btn-icone so-celular" aria-label="Fundos e logo"><Icone nome="paleta" /></NavLink>
            <NavLink to="/musicas" className="btn-icone so-celular" aria-label="Músicas"><Icone nome="musica" /></NavLink>
            <a className="btn-contorno pequeno" href="#/player" target="_blank" rel="noreferrer">
              <Icone nome="externo" tam={15} /> <span className="so-pc-inline">Abrir player</span>
            </a>
          </div>
        </div>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/promocoes" element={<Promocoes />} />
          <Route path="/promocao/nova" element={<PromoEditor />} />
          <Route path="/promocao/:id" element={<PromoEditor />} />
          <Route path="/apresentacoes" element={<Apresentacoes />} />
          <Route path="/apresentacao/:id" element={<ApresentacaoEditor />} />
          <Route path="/tvs" element={<Tvs />} />
          <Route path="/fundos" element={<Fundos />} />
          <Route path="/musicas" element={<Musicas />} />
          <Route path="/encartes" element={<Encartes />} />
          <Route path="/encarte/:id" element={<EncarteEditor />} />
          <Route path="*" element={<Inicio />} />
        </Routes>
      </main>
    </div>
  );
}

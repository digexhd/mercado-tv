import { type FormEvent, useEffect, useState } from "react";
import { Icone } from "../ui/Icone";
import {
  apagarTv, atualizarTv, comandarTv, lerConfig, listarApresentacoes, listarTvs, MODO, vincularTv,
} from "../data/api";
import type { AcaoTv, Apresentacao, Config, Tv } from "../data/types";

const ONLINE_MS = 20000;

export default function Tvs() {
  const [tvs, setTvs] = useState<Tv[] | null>(null);
  const [apres, setApres] = useState<Apresentacao[]>([]);
  const [config, setConfig] = useState<Config | null>(null);
  const [codigo, setCodigo] = useState("");
  const [nome, setNome] = useState("TV do caixa");
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<string | null>(null);

  async function recarregar() {
    const [t, a, c] = await Promise.all([listarTvs(), listarApresentacoes(), lerConfig()]);
    setTvs(t);
    setApres(a);
    setConfig(c);
    setAgora(Date.now());
  }
  useEffect(() => {
    recarregar();
    const i = setInterval(recarregar, 5000);
    return () => clearInterval(i);
  }, []);

  async function vincular(e: FormEvent) {
    e.preventDefault();
    const ok = await vincularTv(codigo.replace(/\D/g, ""), nome.trim());
    setMsg(ok ? { ok, texto: "TV vinculada! Em alguns segundos ela começa a tocar." } : { ok, texto: "Código não encontrado. Confira o número que aparece na TV." });
    if (ok) setCodigo("");
    recarregar();
  }

  async function comando(t: Tv, acao: AcaoTv) {
    await comandarTv(t.id, acao);
    setEnviado(`${t.id}:${acao}`);
    setTimeout(() => setEnviado(null), 4000);
  }

  async function remover(t: Tv) {
    if (confirmar !== t.id) {
      setConfirmar(t.id);
      return;
    }
    await apagarTv(t.id);
    setConfirmar(null);
    recarregar();
  }

  const linkPlayer = `${location.origin}${location.pathname}#/player`;
  const nomeAtiva = apres.find((a) => a.id === config?.apresentacaoAtiva)?.nome ?? "nenhuma";

  return (
    <div>
      <header className="topo">
        <h1>TVs</h1>
      </header>

      <section className="bloco">
        <h2>Endereço do player</h2>
        <p className="dica">Abra este endereço no navegador da TV (ou no app da TV). Ele mostra um código para vincular.</p>
        <div className="link-player">
          <code>{linkPlayer}</code>
          <a className="btn-sec" href={linkPlayer} target="_blank" rel="noreferrer">Abrir</a>
        </div>
      </section>

      {MODO === "nuvem" && (
        <section className="bloco">
          <h2>Vincular TV</h2>
          <form className="linha" onSubmit={vincular}>
            <label className="campo">
              <span>Código que aparece na TV</span>
              <input id="tv-codigo" inputMode="numeric" placeholder="123 456" value={codigo} onChange={(e) => setCodigo(e.target.value)} required />
            </label>
            <label className="campo">
              <span>Nome</span>
              <input id="tv-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <button className="btn-principal alinhar-base">Vincular</button>
          </form>
          {msg && <p className={msg.ok ? "dica sucesso" : "dica erro"}>{msg.texto}</p>}
        </section>
      )}

      <section className="bloco">
        <h2>Suas TVs</h2>
        {tvs === null ? (
          <p className="dica">Carregando…</p>
        ) : tvs.length === 0 ? (
          <p className="dica">Nenhuma TV vinculada ainda.</p>
        ) : (
          tvs.map((t) => {
            const online = agora - t.vistoEm < ONLINE_MS;
            return (
              <div key={t.id} className="tv-item">
                <div className="tv-topo">
                  <span className={online ? "bolinha on" : "bolinha"} />
                  <strong>{t.nome}</strong>
                  <span className="dica">
                    {online
                      ? `Online · ${t.info.estado ?? ""}${t.info.total ? ` · slide ${t.info.slide} de ${t.info.total}` : ""}`
                      : t.vistoEm
                        ? `Offline · visto ${new Date(t.vistoEm).toLocaleString("pt-BR")}`
                        : "Offline · ainda não abriu o player"}
                  </span>
                </div>
                <label className="campo">
                  <span>Apresentação nesta TV</span>
                  <select value={t.apresentacaoId ?? ""} onChange={async (e) => { await atualizarTv(t.id, { apresentacaoId: e.target.value || null }); recarregar(); }}>
                    <option value="">Usar a principal ({nomeAtiva})</option>
                    {apres.map((a) => (
                      <option key={a.id} value={a.id}>{a.nome}{a.publicadoEm ? "" : " (não publicada)"}</option>
                    ))}
                  </select>
                </label>
                <div className="tv-controles">
                  {([
                    ["pausar", "Pausar", "pausa"],
                    ["retomar", "Retomar", "play"],
                    ["reiniciar", "Do início", "reiniciar"],
                    ["recarregar", "Atualizar", "atualizar"],
                  ] as [AcaoTv, string, string][]).map(([a, r, ic]) => (
                    <button key={a} className="btn-sec" onClick={() => comando(t, a)}>
                      <Icone nome={enviado === `${t.id}:${a}` ? "check" : ic} tam={15} /> {enviado === `${t.id}:${a}` ? "Enviado" : r}
                    </button>
                  ))}
                  {MODO === "nuvem" && (
                    <button className={confirmar === t.id ? "btn-sec perigo confirmar" : "btn-sec perigo"} onClick={() => remover(t)}>
                      {confirmar === t.id ? "Desvincular?" : "Desvincular"}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

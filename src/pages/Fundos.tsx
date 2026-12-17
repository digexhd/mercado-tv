import { useEffect, useState } from "react";
import { FUNDOS_PADRAO } from "../art/backgrounds";
import { limparMiniatura, miniaturaFundo } from "../art/recursos";
import {
  apagarBlob, apagarFundoEnviado, lerBlob, lerConfig, listarFundosEnviados,
  novoId, salvarBlob, salvarConfig, salvarFundoEnviado,
} from "../data/api";
import type { Config, FundoEnviado } from "../data/types";

export default function Fundos() {
  const [config, setConfig] = useState<Config | null>(null);
  const [enviados, setEnviados] = useState<{ f: FundoEnviado; url: string }[]>([]);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [logos, setLogos] = useState<{ branca?: string; preta?: string }>({});

  async function recarregar() {
    const c = await lerConfig();
    setConfig(c);
    const l = await listarFundosEnviados();
    const itens = [];
    for (const f of l) {
      const b = await lerBlob(f.blobId);
      if (b) itens.push({ f, url: URL.createObjectURL(b) });
    }
    setEnviados(itens);
    const url = async (id: string | null) => {
      if (!id) return undefined;
      const b = await lerBlob(id);
      return b ? URL.createObjectURL(b) : undefined;
    };
    setLogos({ branca: await url(c.logoBrancaBlobId), preta: await url(c.logoPretaBlobId) });
  }
  useEffect(() => {
    recarregar();
  }, []);

  async function enviarFundos(arqs: FileList | null) {
    if (!arqs) return;
    for (const a of Array.from(arqs)) {
      const blobId = await salvarBlob(a, "fundos");
      await salvarFundoEnviado({ id: novoId("up_"), nome: a.name.replace(/\.\w+$/, ""), blobId, criadoEm: Date.now() });
    }
    recarregar();
  }

  async function apagarFundo(f: FundoEnviado) {
    if (confirmar !== f.id) {
      setConfirmar(f.id);
      return;
    }
    setConfirmar(null);
    limparMiniatura(f.id);
    await apagarFundoEnviado(f);
    recarregar();
  }

  async function enviarLogo(tipo: "branca" | "preta", arq: File | undefined) {
    if (!arq || !config) return;
    const chave = tipo === "branca" ? "logoBrancaBlobId" : "logoPretaBlobId";
    if (config[chave]) await apagarBlob(config[chave]!);
    const id = await salvarBlob(arq, "logos");
    await salvarConfig({ ...config, [chave]: id });
    recarregar();
  }

  async function removerLogo(tipo: "branca" | "preta") {
    if (!config) return;
    const chave = tipo === "branca" ? "logoBrancaBlobId" : "logoPretaBlobId";
    if (config[chave]) await apagarBlob(config[chave]!);
    await salvarConfig({ ...config, [chave]: null });
    recarregar();
  }

  async function alternarAleatorio() {
    if (!config) return;
    await salvarConfig({ ...config, fundoAleatorio: !config.fundoAleatorio });
    recarregar();
  }

  if (!config) return <div className="carregando">Carregando…</div>;

  return (
    <div>
      <header className="topo">
        <h1>Fundos e logo</h1>
      </header>

      <section className="bloco">
        <h2>Logo do mercado</h2>
        <p className="dica">Envie a logo em PNG sem fundo. O sistema usa a branca em fundos escuros e a preta em fundos claros. Se só tiver uma, ela é usada em todos.</p>
        <div className="logos">
          {(["branca", "preta"] as const).map((t) => (
            <div key={t} className={`logo-caixa ${t}`}>
              <div className="logo-previa">{logos[t] ? <img src={logos[t]} alt={`Logo ${t}`} /> : <span>Sem logo {t}</span>}</div>
              <div className="logo-acoes">
                <label className="upload pequeno">
                  <input type="file" accept="image/png,image/webp,image/svg+xml" onChange={(e) => enviarLogo(t, e.target.files?.[0])} />
                  {logos[t] ? "Trocar" : `Enviar logo ${t}`}
                </label>
                {logos[t] && <button className="link" onClick={() => removerLogo(t)}>remover</button>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bloco">
        <h2>Fundos</h2>
        <label className="interruptor">
          <input type="checkbox" checked={config.fundoAleatorio} onChange={alternarAleatorio} />
          <span>Sortear um fundo automaticamente em cada nova promoção</span>
        </label>

        <h3>Seus fundos</h3>
        <div className="grade-fundos">
          {enviados.map(({ f, url }) => (
            <figure key={f.id} className="fundo-item">
              <img src={url} alt={f.nome} />
              <figcaption>
                <span>{f.nome}</span>
                <button className="link perigo" onClick={() => apagarFundo(f)}>{confirmar === f.id ? "confirmar?" : "apagar"}</button>
              </figcaption>
            </figure>
          ))}
          <label className="fundo-item novo">
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(e) => enviarFundos(e.target.files)} />
            <span>+ Enviar fundos</span>
            <small>JPG ou PNG, ideal 1920×1080</small>
          </label>
        </div>

        <h3>Fundos padrão</h3>
        <div className="grade-fundos">
          {FUNDOS_PADRAO.map((f) => (
            <figure key={f.id} className="fundo-item">
              <img src={miniaturaFundo(f)} alt={f.nome} />
              <figcaption><span>{f.nome}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

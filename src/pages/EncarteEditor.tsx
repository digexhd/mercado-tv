import { useEffect, useRef, useState } from "react";
import { Icone } from "../ui/Icone";
import { useNavigate, useParams } from "react-router-dom";
import {
  lerBlob, lerConfig, lerEncarte, listarFundosEnviados, listarPromocoes, novoId, salvarBlob, salvarConfig, salvarEncarte,
} from "../data/api";
import type { Config, DadosLoja, Encarte, FormatoEncarte, FundoEnviado, ItemEncarte, Promocao } from "../data/types";
import { desenharEncarte, FORMATOS, TEMAS, TITULOS_PRONTOS, type RecursosEncarte } from "../art/encarte";
import { carregarFontes, formatarPreco } from "../art/render";
import { carregarImagem, type Desenhavel, prepararProduto } from "../art/image";
import { useArquivo } from "../data/miniaturas";

function lerPreco(txt: string): number | null {
  const limpo = txt.replace(/[^\d,.]/g, "");
  if (!limpo) return null;
  const norm = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const v = Math.round(parseFloat(norm) * 100);
  return Number.isFinite(v) && v > 0 ? v : null;
}
const precoTexto = (c: number | null) => (c == null ? "" : `${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`);

function Mini({ blobId }: { blobId: string | null }) {
  const url = useArquivo(blobId);
  return <div className="mini mini-encarte">{url ? <img src={url} alt="" /> : <span><Icone nome="camera" tam={22} /></span>}</div>;
}

/** Campo de preço que deixa digitar livremente e só salva quando o valor é válido. */
function CampoPreco({ valor, aoMudar, placeholder, rotulo }: { valor: number | null; aoMudar: (c: number | null) => void; placeholder: string; rotulo: string }) {
  const [txt, setTxt] = useState(precoTexto(valor));
  useEffect(() => {
    if (lerPreco(txt) !== valor) setTxt(precoTexto(valor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
  return (
    <input
      aria-label={rotulo}
      inputMode="decimal"
      placeholder={placeholder}
      value={txt}
      onChange={(e) => {
        setTxt(e.target.value);
        aoMudar(lerPreco(e.target.value));
      }}
    />
  );
}

export default function EncarteEditor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [enc, setEnc] = useState<Encarte | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [promos, setPromos] = useState<Promocao[]>([]);
  const [fundos, setFundos] = useState<FundoEnviado[]>([]);
  const [formato, setFormato] = useState<FormatoEncarte>("feed");
  const [rec, setRec] = useState<RecursosEncarte>({ logoBranca: null, logoPreta: null, fundoImagem: null, imagens: new Map() });
  const [versaoImg, setVersaoImg] = useState(0);
  const [salvo, setSalvo] = useState(true);
  const [seletor, setSeletor] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [baixando, setBaixando] = useState(false);
  const [lojaAberta, setLojaAberta] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const timerLoja = useRef<number | undefined>(undefined);

  // ---------- carregar ----------
  useEffect(() => {
    (async () => {
      await carregarFontes();
      const e = await lerEncarte(id!);
      if (!e) return navegar("/encartes");
      const [c, p, f] = await Promise.all([lerConfig(), listarPromocoes(), listarFundosEnviados()]);
      const img = async (bid: string | null) => {
        if (!bid) return null;
        const b = await lerBlob(bid);
        return b ? carregarImagem(b) : null;
      };
      setRec((r) => ({ ...r, logoBranca: null, logoPreta: null }));
      const [lb, lp] = await Promise.all([img(c.logoBrancaBlobId), img(c.logoPretaBlobId)]);
      setRec((r) => ({ ...r, logoBranca: lb, logoPreta: lp }));
      setConfig(c);
      setLojaAberta(!c.loja.telefone && !c.loja.endereco);
      setPromos(p);
      setFundos(f);
      setEnc(e);
    })();
  }, [id, navegar]);

  // imagens dos produtos (carrega as que faltam)
  useEffect(() => {
    if (!enc) return;
    const faltam = enc.itens.map((i) => i.imagemBlobId).filter((b): b is string => !!b && !rec.imagens.has(b));
    if (!faltam.length) return;
    (async () => {
      for (const b of faltam) {
        const blob = await lerBlob(b);
        if (blob) rec.imagens.set(b, prepararProduto(await carregarImagem(blob)));
      }
      setVersaoImg((v) => v + 1);
    })();
  }, [enc, rec.imagens]);

  // fundo enviado (opcional)
  useEffect(() => {
    if (!enc) return;
    const f = fundos.find((x) => x.id === enc.fundoId);
    if (!f) {
      setRec((r) => (r.fundoImagem ? { ...r, fundoImagem: null } : r));
      return;
    }
    lerBlob(f.blobId).then(async (b) => {
      const im: Desenhavel | null = b ? await carregarImagem(b) : null;
      setRec((r) => ({ ...r, fundoImagem: im }));
    });
  }, [enc?.fundoId, fundos]); // eslint-disable-line react-hooks/exhaustive-deps

  // desenhar a prévia
  useEffect(() => {
    if (!enc || !config || !canvas.current) return;
    const raf = requestAnimationFrame(() => desenharEncarte(canvas.current!, enc, formato, config.loja, rec));
    return () => cancelAnimationFrame(raf);
  }, [enc, config, formato, rec, versaoImg]);

  // ---------- alterações (salvam sozinhas) ----------
  function alterar(fn: (e: Encarte) => Encarte) {
    setEnc((e) => {
      if (!e) return e;
      const novo = { ...fn(e), atualizadoEm: Date.now() };
      setSalvo(false);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(async () => {
        await salvarEncarte(novo);
        setSalvo(true);
      }, 600);
      return novo;
    });
  }
  const mudarItem = (itemId: string, patch: Partial<ItemEncarte>) =>
    alterar((e) => ({ ...e, itens: e.itens.map((i) => (i.id === itemId ? { ...i, ...patch } : i)) }));
  const mover = (i: number, d: number) =>
    alterar((e) => {
      const j = i + d;
      if (j < 0 || j >= e.itens.length) return e;
      const it = [...e.itens];
      [it[i], it[j]] = [it[j], it[i]];
      return { ...e, itens: it };
    });

  function mudarLoja(patch: Partial<DadosLoja>) {
    setConfig((c) => {
      if (!c) return c;
      const loja = { ...c.loja, ...patch };
      clearTimeout(timerLoja.current);
      timerLoja.current = window.setTimeout(() => salvarConfig({ loja }), 700);
      return { ...c, loja };
    });
  }

  function adicionarPromos() {
    const novos = marcados
      .map((pid) => promos.find((p) => p.id === pid))
      .filter((p): p is Promocao => !!p)
      .map<ItemEncarte>((p) => ({
        id: novoId("i_"), nome: p.nome, preco: p.preco, precoAnterior: p.precoAnterior, unidade: p.unidade, imagemBlobId: p.produtoBlobId, escala: 1,
      }));
    alterar((e) => ({ ...e, itens: [...e.itens, ...novos] }));
    setMarcados([]);
    setSeletor(false);
  }

  function produtoNovo() {
    alterar((e) => ({
      ...e,
      itens: [...e.itens, { id: novoId("i_"), nome: "", preco: 0, precoAnterior: null, unidade: "", imagemBlobId: null, escala: 1 }],
    }));
  }

  async function enviarFoto(item: ItemEncarte, arq: File | undefined) {
    if (!arq) return;
    setMsg(`Enviando foto de ${item.nome || "produto"}…`);
    try {
      const bid = await salvarBlob(arq, "produtos");
      rec.imagens.set(bid, prepararProduto(await carregarImagem(arq)));
      mudarItem(item.id, { imagemBlobId: bid, escala: 1 });
      setMsg(null);
    } catch (e) {
      setMsg(`Erro ao enviar: ${(e as Error).message}`);
    }
  }

  // ---------- baixar / compartilhar ----------
  async function gerar(f: FormatoEncarte): Promise<File> {
    const c = document.createElement("canvas");
    desenharEncarte(c, enc!, f, config!.loja, rec);
    const blob: Blob = await new Promise((ok) => c.toBlob((b) => ok(b!), "image/jpeg", 0.95));
    const data = new Date().toISOString().slice(0, 10);
    return new File([blob], `encarte-${data}-${f}.jpg`, { type: "image/jpeg" });
  }
  async function baixar(formatos: FormatoEncarte[]) {
    setBaixando(true);
    for (const f of formatos) {
      const arq = await gerar(f);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(arq);
      a.download = arq.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      await new Promise((r) => setTimeout(r, 400));
    }
    setBaixando(false);
  }
  const podeCompartilhar = typeof navigator !== "undefined" && "canShare" in navigator;
  async function compartilhar() {
    try {
      const arq = await gerar(formato);
      if (navigator.canShare?.({ files: [arq] })) await navigator.share({ files: [arq], title: enc!.titulo });
      else baixar([formato]);
    } catch {
      /* cancelado */
    }
  }

  if (!enc || !config) return <div className="carregando">Carregando…</div>;
  const semPreco = enc.itens.filter((i) => !i.preco).length;
  const semFoto = enc.itens.filter((i) => !i.imagemBlobId).length;

  return (
    <div>
      <header className="topo">
        <button className="btn-voltar" onClick={() => navegar("/encartes")}><Icone nome="voltar" tam={16} /> Voltar</button>
        <h1>Encarte</h1>
        <span className="estado-salvo">{salvo ? "Salvo ✓" : "Salvando…"}</span>
      </header>

      <div className="editor-grade encarte-grade">
        <section className="previa-col">
          <div className="chips formatos">
            {(Object.keys(FORMATOS) as FormatoEncarte[]).map((f) => (
              <button key={f} className={formato === f ? "chip ativo" : "chip"} onClick={() => setFormato(f)}>
                {FORMATOS[f].nome} <small>{FORMATOS[f].dica}</small>
              </button>
            ))}
          </div>
          <div className={`previa previa-encarte ${formato}`}>
            <canvas ref={canvas} />
          </div>
          <div className="previa-acoes">
            <button className="btn-principal" disabled={baixando} onClick={() => baixar([formato])}><Icone nome="baixar" tam={16} /> Baixar {FORMATOS[formato].nome.toLowerCase()}</button>
            <button className="btn-sec" disabled={baixando} onClick={() => baixar(["feed", "story"])}><Icone nome="baixar" tam={16} /> Feed + story</button>
            {podeCompartilhar && <button className="btn-sec" onClick={compartilhar}><Icone nome="compartilhar" tam={16} /> Compartilhar</button>}
          </div>
          {(semPreco > 0 || semFoto > 0) && (
            <p className="dica erro">
              {semFoto > 0 && `${semFoto} produto(s) sem foto. `}
              {semPreco > 0 && `${semPreco} produto(s) sem preço.`}
            </p>
          )}
        </section>

        <section className="form-col">
          <div className="campo">
            <span>Título</span>
            <input value={enc.titulo} maxLength={40} onChange={(e) => alterar((x) => ({ ...x, titulo: e.target.value.toUpperCase() }))} />
            <div className="chips">
              {TITULOS_PRONTOS.map((t) => (
                <button key={t} className={enc.titulo === t ? "chip ativo" : "chip"} onClick={() => alterar((x) => ({ ...x, titulo: t }))}>{t}</button>
              ))}
            </div>
          </div>

          <div className="linha">
            <label className="campo">
              <span>Válido de <em>(opcional)</em></span>
              <input type="date" value={enc.validadeDe} onChange={(e) => alterar((x) => ({ ...x, validadeDe: e.target.value }))} />
            </label>
            <label className="campo">
              <span>Até</span>
              <input type="date" value={enc.validadeAte} onChange={(e) => alterar((x) => ({ ...x, validadeAte: e.target.value }))} />
            </label>
          </div>

          <div className="campo">
            <span>Tema</span>
            <div className="temas">
              {TEMAS.map((t) => (
                <button key={t.id} className={enc.tema === t.id && !enc.fundoId ? "tema ativo" : "tema"} onClick={() => alterar((x) => ({ ...x, tema: t.id, fundoId: null }))}>
                  <span style={{ background: `linear-gradient(135deg, ${t.fundo[1]} 50%, ${t.faixa} 50%)` }} />
                  {t.nome}
                </button>
              ))}
            </div>
            {fundos.length > 0 && (
              <>
                <span className="dica">Ou use um dos seus fundos (com as cores do tema escolhido):</span>
                <div className="fundos-mini">
                  {fundos.map((f) => (
                    <BotaoFundo key={f.id} f={f} ativo={enc.fundoId === f.id} aoClicar={() => alterar((x) => ({ ...x, fundoId: x.fundoId === f.id ? null : f.id }))} />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="campo">
            <span>Estilo dos produtos</span>
            <div className="chips">
              <button className={enc.estilo === "cartoes" ? "chip ativo" : "chip"} onClick={() => alterar((x) => ({ ...x, estilo: "cartoes" }))}>Em cartões brancos</button>
              <button className={enc.estilo === "solto" ? "chip ativo" : "chip"} onClick={() => alterar((x) => ({ ...x, estilo: "solto" }))}>Soltos no fundo</button>
            </div>
          </div>

          <div className="campo">
            <span>Produtos ({enc.itens.length})</span>
            <div className="itens-encarte">
              {enc.itens.map((it, i) => (
                <div key={it.id} className="item-encarte">
                  <label className="foto-item" title="Trocar foto">
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => enviarFoto(it, e.target.files?.[0])} />
                    <Mini blobId={it.imagemBlobId} />
                  </label>
                  <div className="item-campos">
                    <input aria-label="Nome do produto" placeholder="Nome do produto" value={it.nome} maxLength={50} onChange={(e) => mudarItem(it.id, { nome: e.target.value })} />
                    <div className="linha-precos">
                      <CampoPreco rotulo="Preço" placeholder="Preço" valor={it.preco || null} aoMudar={(c) => mudarItem(it.id, { preco: c ?? 0 })} />
                      <CampoPreco rotulo="Preço anterior" placeholder="De (opcional)" valor={it.precoAnterior} aoMudar={(c) => mudarItem(it.id, { precoAnterior: c })} />
                      <select aria-label="Unidade" value={it.unidade} onChange={(e) => mudarItem(it.id, { unidade: e.target.value })}>
                        <option value="">—</option>
                        <option value="kg">/kg</option>
                        <option value="un">/un</option>
                        <option value="pct">/pct</option>
                        <option value="cx">/cx</option>
                      </select>
                    </div>
                    <label className="tamanho">
                      Tamanho {Math.round(it.escala * 100)}%
                      <input type="range" min={0.5} max={1.4} step={0.05} value={it.escala} onChange={(e) => mudarItem(it.id, { escala: parseFloat(e.target.value) })} />
                    </label>
                  </div>
                  <div className="item-acoes vertical">
                    <button onClick={() => mover(i, -1)} disabled={i === 0} title="Subir"><Icone nome="subir" tam={15} /></button>
                    <button onClick={() => mover(i, 1)} disabled={i === enc.itens.length - 1} title="Descer"><Icone nome="descer" tam={15} /></button>
                    <button className="perigo" onClick={() => alterar((x) => ({ ...x, itens: x.itens.filter((y) => y.id !== it.id) }))} title="Remover"><Icone nome="lixo" tam={15} /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="adicionar">
              <button className="btn-sec" onClick={() => setSeletor(true)}><Icone nome="etiqueta" tam={16} /> Das promoções</button>
              <button className="btn-sec" onClick={produtoNovo}><Icone nome="mais" tam={16} /> Produto novo</button>
            </div>
            {msg && <p className="dica">{msg}</p>}
            <p className="dica">Dica: 6 produtos ficam ótimos no feed. A grade se ajusta sozinha para qualquer quantidade. Clique na foto para trocar.</p>
          </div>

          <details className="campo loja" open={lojaAberta} onToggle={(e) => setLojaAberta((e.target as HTMLDetailsElement).open)}>
            <summary>Dados do rodapé (vale para todos os encartes)</summary>
            <label className="campo">
              <span>Telefone / WhatsApp</span>
              <input value={config.loja.telefone} placeholder="(22) 99999-9999" onChange={(e) => mudarLoja({ telefone: e.target.value })} />
            </label>
            <label className="campo">
              <span>Endereço</span>
              <input value={config.loja.endereco} placeholder="Rua, número - Bairro - Cidade/UF" onChange={(e) => mudarLoja({ endereco: e.target.value })} />
            </label>
            <label className="campo">
              <span>Instagram</span>
              <input value={config.loja.instagram} placeholder="@seumercado" onChange={(e) => mudarLoja({ instagram: e.target.value })} />
            </label>
            {!rec.logoBranca && !rec.logoPreta && <p className="dica erro">Envie a logo em "Fundos e logo" para ela aparecer no encarte.</p>}
          </details>
        </section>
      </div>

      {seletor && (
        <div className="modal-fundo" onClick={() => setSeletor(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <header className="modal-topo">
              <h2>Escolher das promoções</h2>
              <button className="btn-voltar" onClick={() => setSeletor(false)}><Icone nome="fechar" tam={16} /> Fechar</button>
            </header>
            {promos.length === 0 ? (
              <p className="dica">Nenhuma promoção criada ainda. Use "Produto novo".</p>
            ) : (
              <div className="grade-escolha">
                {promos.map((p) => {
                  const m = marcados.includes(p.id);
                  return (
                    <button key={p.id} className={m ? "escolha marcado" : "escolha"} onClick={() => setMarcados((s) => (m ? s.filter((x) => x !== p.id) : [...s, p.id]))}>
                      <Mini blobId={p.produtoBlobId} />
                      <strong>{p.nome}</strong>
                      <span className="dica">{formatarPreco(p.preco).texto}</span>
                    </button>
                  );
                })}
              </div>
            )}
            <button className="btn-principal" disabled={!marcados.length} onClick={adicionarPromos}>
              Adicionar {marcados.length || ""} ao encarte
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function BotaoFundo({ f, ativo, aoClicar }: { f: FundoEnviado; ativo: boolean; aoClicar: () => void }) {
  const url = useArquivo(f.blobId);
  return (
    <button className={ativo ? "fundo-mini ativo" : "fundo-mini"} onClick={aoClicar} title={f.nome}>
      {url && <img src={url} alt={f.nome} />}
    </button>
  );
}

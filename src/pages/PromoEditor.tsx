import { useEffect, useMemo, useRef, useState } from "react";
import { Icone } from "../ui/Icone";
import { useNavigate, useParams } from "react-router-dom";
import { carregarFontes, desenharArte, exportarArte, formatarPreco, LAYOUTS } from "../art/render";
import { carregarImagem, prepararProduto } from "../art/image";
import { carregarRecursos, miniaturaFundo, type Recursos, sortear } from "../art/recursos";
import { apagarBlob, lerBlob, lerPromocao, novoId, salvarBlob, salvarConfig, salvarPromocao } from "../data/api";
import { ETIQUETAS, type Promocao } from "../data/types";

function lerPreco(txt: string): number | null {
  const limpo = txt.replace(/[^\d,.]/g, "");
  if (!limpo) return null;
  // aceita "12,99", "12.99", "1.299,90"
  const norm = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const v = Math.round(parseFloat(norm) * 100);
  return Number.isFinite(v) && v > 0 ? v : null;
}
const precoTexto = (c: number | null) => (c == null ? "" : formatarPreco(c).inteiro.replace(/\./g, "") + "," + formatarPreco(c).centavos);

export default function PromoEditor() {
  const { id } = useParams();
  const navegar = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [rec, setRec] = useState<Recursos | null>(null);
  const [original, setOriginal] = useState<Promocao | null>(null);
  const [nome, setNome] = useState("");
  const [precoTxt, setPrecoTxt] = useState("");
  const [antigoTxt, setAntigoTxt] = useState("");
  const [unidade, setUnidade] = useState("");
  const [etiqueta, setEtiqueta] = useState("OFERTA!");
  const [etiquetaLivre, setEtiquetaLivre] = useState("");
  const [produtoBlob, setProdutoBlob] = useState<Blob | null>(null);
  const [produtoImg, setProdutoImg] = useState<HTMLCanvasElement | null>(null);
  const [fundoId, setFundoId] = useState("");
  const [layout, setLayout] = useState(0);
  const [escala, setEscala] = useState(1);
  const [duracao, setDuracao] = useState(10);
  const [salvando, setSalvando] = useState(false);
  const [imagemNova, setImagemNova] = useState(false);
  const [pronto, setPronto] = useState(false);

  // carregar recursos + promoção existente
  useEffect(() => {
    let vivo = true;
    (async () => {
      await carregarFontes();
      const r = await carregarRecursos();
      if (!vivo) return;
      setRec(r);
      if (id) {
        const p = await lerPromocao(id);
        if (!p) return navegar("/promocoes");
        setOriginal(p);
        setNome(p.nome);
        setPrecoTxt(precoTexto(p.preco));
        setAntigoTxt(precoTexto(p.precoAnterior));
        setUnidade(p.unidade);
        if (p.etiqueta && !ETIQUETAS.includes(p.etiqueta)) {
          setEtiqueta("__livre");
          setEtiquetaLivre(p.etiqueta);
        } else setEtiqueta(p.etiqueta);
        setFundoId(r.fundos.some((f) => f.id === p.fundoId) ? p.fundoId : r.fundos[0].id);
        setLayout(p.layout);
        setEscala(p.escala);
        setDuracao(p.duracao);
        if (p.produtoBlobId) {
          const b = await lerBlob(p.produtoBlobId);
          if (b) {
            setProdutoBlob(b);
            setProdutoImg(prepararProduto(await carregarImagem(b)));
          }
        }
      } else {
        setFundoId(r.config.fundoAleatorio ? sortear(r.fundos).id : r.fundos[0].id);
        const opcoes = LAYOUTS.map((_, i) => i);
        setLayout(sortear(opcoes, r.config.ultimoLayout ?? undefined));
      }
      setPronto(true);
    })();
    return () => {
      vivo = false;
    };
  }, [id, navegar]);

  const fundo = useMemo(() => rec?.fundos.find((f) => f.id === fundoId) ?? rec?.fundos[0], [rec, fundoId]);
  const etiquetaFinal = etiqueta === "__livre" ? etiquetaLivre.trim().toUpperCase() : etiqueta;
  const preco = lerPreco(precoTxt);
  const precoAnterior = lerPreco(antigoTxt);

  // redesenhar a pré-visualização
  useEffect(() => {
    if (!pronto || !rec || !fundo || !canvasRef.current) return;
    const raf = requestAnimationFrame(() => {
      desenharArte(canvasRef.current!, {
        nome: nome || "Nome do produto",
        preco: preco ?? 999,
        precoAnterior: precoAnterior && preco && precoAnterior > preco ? precoAnterior : null,
        unidade,
        etiqueta: etiquetaFinal,
        produto: produtoImg,
        fundo,
        layout,
        escala,
        logoBranca: rec.logoBranca,
        logoPreta: rec.logoPreta,
      });
    });
    return () => cancelAnimationFrame(raf);
  }, [pronto, rec, fundo, nome, preco, precoAnterior, unidade, etiquetaFinal, produtoImg, layout, escala]);

  async function escolherImagem(arq: File | undefined) {
    if (!arq) return;
    setProdutoBlob(arq);
    setImagemNova(true);
    setProdutoImg(prepararProduto(await carregarImagem(arq)));
    setEscala(1);
  }

  const erros: string[] = [];
  if (!nome.trim()) erros.push("Digite o nome do produto");
  if (!preco) erros.push("Informe o preço");
  if (!produtoBlob) erros.push("Envie a imagem do produto");

  async function salvar() {
    if (erros.length || !canvasRef.current || !rec || !fundo) return;
    setSalvando(true);
    try {
      // garante que a arte final está atualizada antes de exportar
      desenharArte(canvasRef.current, {
        nome, preco: preco!, precoAnterior: precoAnterior && precoAnterior > preco! ? precoAnterior : null,
        unidade, etiqueta: etiquetaFinal, produto: produtoImg, fundo, layout, escala,
        logoBranca: rec.logoBranca, logoPreta: rec.logoPreta,
      });
      const arte = await exportarArte(canvasRef.current);
      const artBlobId = await salvarBlob(arte, "artes");
      let produtoBlobId = original?.produtoBlobId ?? null;
      const trocouImagem = !original || imagemNova;
      if (trocouImagem && produtoBlob) {
        produtoBlobId = await salvarBlob(produtoBlob, "produtos");
        if (original?.produtoBlobId) await apagarBlob(original.produtoBlobId);
      }
      if (original?.artBlobId) await apagarBlob(original.artBlobId);
      const agora = Date.now();
      await salvarPromocao({
        id: original?.id ?? novoId("p_"),
        nome: nome.trim(),
        preco: preco!,
        precoAnterior: precoAnterior && precoAnterior > preco! ? precoAnterior : null,
        unidade,
        etiqueta: etiquetaFinal,
        produtoBlobId,
        fundoId: fundo.id,
        layout,
        escala,
        duracao,
        artBlobId,
        criadoEm: original?.criadoEm ?? agora,
        atualizadoEm: agora,
      });
      if (!original) await salvarConfig({ ultimoLayout: layout });
      navegar("/promocoes");
    } finally {
      setSalvando(false);
    }
  }

  async function baixar() {
    if (!canvasRef.current) return;
    const b = await exportarArte(canvasRef.current);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = `${(nome || "promocao").replace(/[^\w\- ]+/g, "").trim() || "promocao"}.jpg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  if (!rec) return <div className="carregando">Carregando…</div>;

  return (
    <div className="editor">
      <header className="topo">
        <button className="btn-voltar" onClick={() => navegar("/promocoes")}><Icone nome="voltar" tam={16} /> Voltar</button>
        <h1>{original ? "Editar promoção" : "Nova promoção"}</h1>
      </header>

      <div className="editor-grade">
        <section className="previa-col">
          <div className="previa">
            <canvas ref={canvasRef} width={1920} height={1080} />
          </div>
          <div className="previa-acoes">
            <button className="btn-sec" onClick={() => setLayout((l) => sortear(LAYOUTS.map((_, i) => i), l))}><Icone nome="dado" tam={16} /> Outro layout</button>
            <button className="btn-sec" onClick={() => setFundoId((f) => sortear(rec.fundos.map((x) => x.id), f))}><Icone nome="dado" tam={16} /> Outro fundo</button>
            <button className="btn-sec" onClick={baixar}><Icone nome="baixar" tam={16} /> Baixar imagem</button>
          </div>
        </section>

        <section className="form-col">
          <label className="campo">
            <span>Nome do produto</span>
            <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Leite integral 1L" maxLength={60} autoFocus={!id} />
          </label>

          <div className="linha">
            <label className="campo">
              <span>Preço (R$)</span>
              <input value={precoTxt} onChange={(e) => setPrecoTxt(e.target.value)} placeholder="4,99" inputMode="decimal" />
            </label>
            <label className="campo">
              <span>Preço anterior <em>(opcional)</em></span>
              <input value={antigoTxt} onChange={(e) => setAntigoTxt(e.target.value)} placeholder="6,49" inputMode="decimal" />
            </label>
            <label className="campo curto">
              <span>Unidade</span>
              <select value={unidade} onChange={(e) => setUnidade(e.target.value)}>
                <option value="">—</option>
                <option value="kg">/kg</option>
                <option value="un">/un</option>
                <option value="pct">/pct</option>
                <option value="cx">/cx</option>
                <option value="dz">/dz</option>
              </select>
            </label>
          </div>
          {precoAnterior != null && preco != null && precoAnterior <= preco && (
            <p className="dica erro">O preço anterior precisa ser maior que o atual para aparecer.</p>
          )}

          <div className="campo">
            <span>Imagem do produto <em>(de preferência PNG sem fundo)</em></span>
            <label className="upload">
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => escolherImagem(e.target.files?.[0])} />
              <Icone nome="camera" tam={20} /> {produtoBlob ? "Trocar imagem" : "Escolher imagem"}
            </label>
          </div>

          <label className="campo">
            <span>Tamanho do produto: {Math.round(escala * 100)}%{escala !== 1 && <button className="link" onClick={() => setEscala(1)}>automático</button>}</span>
            <input type="range" min={0.5} max={1.6} step={0.05} value={escala} onChange={(e) => setEscala(parseFloat(e.target.value))} />
          </label>

          <div className="campo">
            <span>Etiqueta</span>
            <div className="chips">
              <button className={etiqueta === "" ? "chip ativo" : "chip"} onClick={() => setEtiqueta("")}>Nenhuma</button>
              {ETIQUETAS.map((t) => (
                <button key={t} className={etiqueta === t ? "chip ativo" : "chip"} onClick={() => setEtiqueta(t)}>{t}</button>
              ))}
              <button className={etiqueta === "__livre" ? "chip ativo" : "chip"} onClick={() => setEtiqueta("__livre")}>Outra…</button>
            </div>
            {etiqueta === "__livre" && (
              <input value={etiquetaLivre} onChange={(e) => setEtiquetaLivre(e.target.value)} placeholder="Ex.: SÓ HOJE!" maxLength={22} />
            )}
          </div>

          <div className="campo">
            <span>Layout</span>
            <div className="chips">
              {LAYOUTS.map((n, i) => (
                <button key={n} className={layout === i ? "chip ativo" : "chip"} onClick={() => setLayout(i)}>{i + 1}. {n}</button>
              ))}
            </div>
          </div>

          <div className="campo">
            <span>Fundo</span>
            <div className="fundos-mini">
              {rec.fundos.map((f) => (
                <button key={f.id} className={f.id === fundo?.id ? "fundo-mini ativo" : "fundo-mini"} onClick={() => setFundoId(f.id)} title={f.nome}>
                  <img src={miniaturaFundo(f)} alt={f.nome} />
                </button>
              ))}
            </div>
          </div>

          <label className="campo curto">
            <span>Duração na TV (segundos)</span>
            <input type="number" min={3} max={120} value={duracao} onChange={(e) => setDuracao(Math.max(3, parseInt(e.target.value) || 10))} />
          </label>

          {erros.length > 0 && <p className="dica">Falta: {erros.join(" · ")}</p>}
          <button className="btn-principal" disabled={!!erros.length || salvando} onClick={salvar}>
            {salvando ? "Salvando…" : original ? "Salvar alterações" : "Salvar promoção"}
          </button>
        </section>
      </div>
    </div>
  );
}

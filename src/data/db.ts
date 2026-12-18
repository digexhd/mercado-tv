// Modo demonstração: tudo fica salvo neste navegador (IndexedDB).
// A versão na nuvem (cloud.ts) tem exatamente as mesmas funções.
import { AUDIO_PADRAO } from "./types";
import type { AcaoTv, ConfigAudio, DadosLoja, Encarte, Apresentacao, Config, FundoEnviado, Midia, Promocao, Publicado, Tv } from "./types";
import { montarPublicado } from "./publicar";

const DB_NAME = "mercado-tv";
const STORES = ["promos", "blobs", "fundos", "config", "midias", "apresentacoes", "publicados", "encartes"] as const;
type Store = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = () => {
        for (const s of STORES) {
          if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx<T>(store: Store, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  });
}

const get = <T>(s: Store, k: string) => tx<T | undefined>(s, "readonly", (o) => o.get(k));
const put = async (s: Store, k: string, v: unknown): Promise<void> => {
  await tx<IDBValidKey>(s, "readwrite", (o) => o.put(v, k));
};
const del = async (s: Store, k: string): Promise<void> => {
  await tx<undefined>(s, "readwrite", (o) => o.delete(k));
};
const all = <T>(s: Store) => tx<T[]>(s, "readonly", (o) => o.getAll());

export const MODO = "demo" as const;
export const LIMITE_ARQUIVO: number = 500 * 1024 * 1024;

export const novoId = (prefixo = "") =>
  prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Arquivos ----------
export async function salvarBlob(blob: Blob, _pasta = "geral"): Promise<string> {
  const id = novoId("b_");
  await put("blobs", id, blob);
  return id;
}
export const lerBlob = (id: string) => get<Blob>("blobs", id);
export async function apagarBlob(id: string): Promise<void> {
  await del("blobs", id);
}

// ---------- Promoções ----------
export async function listarPromocoes(): Promise<Promocao[]> {
  const lista = await all<Promocao>("promos");
  return lista.sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}
export const lerPromocao = (id: string) => get<Promocao>("promos", id);
export const salvarPromocao = (p: Promocao) => put("promos", p.id, p);
export async function apagarPromocao(p: Promocao) {
  if (p.artBlobId) await apagarBlob(p.artBlobId);
  if (p.produtoBlobId) await apagarBlob(p.produtoBlobId);
  await del("promos", p.id);
}

// ---------- Fundos enviados ----------
export async function listarFundosEnviados(): Promise<FundoEnviado[]> {
  const l = await all<FundoEnviado>("fundos");
  return l.sort((a, b) => a.criadoEm - b.criadoEm);
}
export const salvarFundoEnviado = (f: FundoEnviado) => put("fundos", f.id, f);
export async function apagarFundoEnviado(f: FundoEnviado) {
  await apagarBlob(f.blobId);
  await del("fundos", f.id);
}

// ---------- Mídias (imagens livres, vídeos, músicas) ----------
export async function listarMidias(): Promise<Midia[]> {
  const l = await all<Midia>("midias");
  return l.sort((a, b) => b.criadoEm - a.criadoEm);
}
export const salvarMidia = (m: Midia) => put("midias", m.id, m);
export async function apagarMidia(m: Midia) {
  await apagarBlob(m.blobId);
  await del("midias", m.id);
}

// ---------- Encartes (Instagram) ----------
export async function listarEncartes(): Promise<Encarte[]> {
  return (await all<Encarte>("encartes")).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}
export const lerEncarte = (id: string) => get<Encarte>("encartes", id);
export async function salvarEncarte(e: Encarte) {
  await put("encartes", e.id, e);
}
export async function apagarEncarte(e: Encarte) {
  await del("encartes", e.id);
}

const LOJA_PADRAO: DadosLoja = { telefone: "", endereco: "", instagram: "" };

// ---------- Configurações ----------
const CONFIG_PADRAO: Config = {
  logoBrancaBlobId: null,
  logoPretaBlobId: null,
  fundoAleatorio: true,
  ultimoLayout: null,
  apresentacaoAtiva: null,
  audio: AUDIO_PADRAO,
  loja: LOJA_PADRAO,
};
export async function lerConfig(): Promise<Config> {
  const c = { ...CONFIG_PADRAO, ...((await get<Config>("config", "geral")) ?? {}) };
  return { ...c, audio: { ...AUDIO_PADRAO, ...c.audio }, loja: { ...LOJA_PADRAO, ...c.loja } };
}
/** Salva só os campos informados (não sobrescreve o resto). */
export async function salvarConfig(patch: Partial<Config>) {
  const atual = await lerConfig();
  await put("config", "geral", { ...atual, ...patch });
}

// ---------- Apresentações ----------
export async function listarApresentacoes(): Promise<Apresentacao[]> {
  const l = await all<Apresentacao>("apresentacoes");
  return l.sort((a, b) => a.criadoEm - b.criadoEm);
}
export const lerApresentacao = (id: string) => get<Apresentacao>("apresentacoes", id);
export const salvarApresentacao = (a: Apresentacao) => put("apresentacoes", a.id, a);
export async function apagarApresentacao(a: Apresentacao) {
  await del("apresentacoes", a.id);
  await del("publicados", a.id);
}
export async function publicarApresentacao(a: Apresentacao): Promise<Apresentacao> {
  const pub = montarPublicado(a, await listarPromocoes(), await listarMidias());
  await put("publicados", a.id, pub);
  const nova = { ...a, publicadoEm: pub.versao };
  await salvarApresentacao(nova);
  return nova;
}

// ---------- TV (no modo demo existe só "esta tela", neste navegador) ----------
interface TvLocal {
  apresentacaoId: string | null;
  comando: { seq: number; acao: AcaoTv | null };
  info: Tv["info"];
  vistoEm: number;
}
async function lerTvLocal(): Promise<TvLocal> {
  return (await get<TvLocal>("config", "tv_local")) ?? { apresentacaoId: null, comando: { seq: 0, acao: null }, info: {}, vistoEm: 0 };
}
export async function listarTvs(): Promise<Tv[]> {
  const t = await lerTvLocal();
  return [{ id: "local", nome: "Esta tela (demonstração)", vinculada: true, ...t }];
}
export async function vincularTv(_codigo: string, _nome: string): Promise<boolean> {
  return false;
}
export async function atualizarTv(_id: string, patch: { nome?: string; apresentacaoId?: string | null }) {
  const t = await lerTvLocal();
  if (patch.apresentacaoId !== undefined) t.apresentacaoId = patch.apresentacaoId;
  await put("config", "tv_local", t);
}
export async function comandarTv(_id: string, acao: AcaoTv) {
  const t = await lerTvLocal();
  t.comando = { seq: t.comando.seq + 1, acao };
  await put("config", "tv_local", t);
}
export async function apagarTv(_id: string) {}

export type EstadoTv =
  | { tipo: "aguardando"; codigo: string }
  | { tipo: "ok"; nome: string; publicado: Publicado | null; comando: { seq: number; acao: AcaoTv | null }; audio: ConfigAudio };

/** Chamado pelo player a cada poucos segundos. */
export async function estadoTv(info: Tv["info"]): Promise<EstadoTv> {
  const t = await lerTvLocal();
  t.info = info;
  t.vistoEm = Date.now();
  await put("config", "tv_local", t);
  const c = await lerConfig();
  const id = t.apresentacaoId ?? c.apresentacaoAtiva;
  const publicado = id ? ((await get<Publicado>("publicados", id)) ?? null) : null;
  return { tipo: "ok", nome: "Esta tela", publicado, comando: t.comando, audio: c.audio };
}

/** O player baixa o arquivo (aqui ele já está no navegador). */
export async function baixarArquivo(id: string): Promise<Blob | null> {
  return (await lerBlob(id)) ?? null;
}

// sessão (no modo demo não há login)
export async function usuarioAtual(): Promise<{ email: string } | null> {
  return { email: "demonstração" };
}
export async function entrar(_email: string, _senha: string): Promise<string | null> {
  return null;
}
export async function sair() {}
export function aoMudarSessao(_cb: () => void) {
  return () => {};
}

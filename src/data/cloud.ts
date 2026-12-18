// Modo nuvem: dados no Supabase (banco + arquivos), compartilhados entre
// o celular do seu pai, o seu PC e a TV. Mesmas funções do db.ts.
import { createClient } from "@supabase/supabase-js";
import { AUDIO_PADRAO } from "./types";
import type { AcaoTv, ConfigAudio, DadosLoja, Encarte, Apresentacao, Config, FundoEnviado, Midia, Promocao, Publicado, Tv } from "./types";
import { montarPublicado } from "./publicar";
import type { EstadoTv } from "./db";

const URL_SUPABASE = import.meta.env.VITE_SUPABASE_URL as string;
const CHAVE = import.meta.env.VITE_SUPABASE_KEY as string;
const BUCKET = "midia";

export const supabase = URL_SUPABASE && CHAVE ? createClient(URL_SUPABASE, CHAVE) : (null as never);

export const MODO = "nuvem" as const;
export const LIMITE_ARQUIVO: number = 50 * 1024 * 1024; // limite do plano gratuito

export const novoId = (prefixo = "") =>
  prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

function erro(e: { message: string } | null) {
  if (e) throw new Error(e.message);
}

// id do usuário logado (cada login é um mercado)
async function meuId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error("Sessão expirada. Entre de novo.");
  return id;
}

// ---------- registros genéricos ----------
async function listar<T>(tipo: string): Promise<T[]> {
  const { data, error } = await supabase.from("registros").select("dados").eq("tipo", tipo);
  erro(error);
  return (data ?? []).map((r) => r.dados as T);
}
async function ler<T>(tipo: string, id: string): Promise<T | undefined> {
  const { data, error } = await supabase.from("registros").select("dados").eq("tipo", tipo).eq("id", id).maybeSingle();
  erro(error);
  return (data?.dados as T) ?? undefined;
}
async function gravar(tipo: string, id: string, dados: unknown) {
  const { error } = await supabase
    .from("registros")
    .upsert({ dono: await meuId(), tipo, id, dados, atualizado_em: new Date().toISOString() }, { onConflict: "dono,tipo,id" });
  erro(error);
}
async function remover(tipo: string, id: string) {
  const { error } = await supabase.from("registros").delete().eq("tipo", tipo).eq("id", id);
  erro(error);
}

// ---------- Arquivos ----------
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg",
  "video/mp4": "mp4", "video/webm": "webm", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/ogg": "ogg",
};
export async function salvarBlob(blob: Blob, pasta = "geral"): Promise<string> {
  if (blob.size > LIMITE_ARQUIVO) throw new Error("Arquivo maior que 50 MB (limite do plano gratuito).");
  const caminho = `${await meuId()}/${pasta}/${novoId()}.${EXT[blob.type] ?? "bin"}`;
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, blob, {
    contentType: blob.type || "application/octet-stream",
    cacheControl: "31536000", // arquivos nunca mudam (nome aleatório)
  });
  erro(error);
  return caminho;
}
export const urlPublica = (caminho: string) => supabase.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl;
export async function lerBlob(caminho: string): Promise<Blob | undefined> {
  if (!caminho) return undefined;
  const r = await fetch(urlPublica(caminho));
  return r.ok ? r.blob() : undefined;
}
export async function apagarBlob(caminho: string) {
  await supabase.storage.from(BUCKET).remove([caminho]);
}

// ---------- Promoções ----------
export async function listarPromocoes(): Promise<Promocao[]> {
  return (await listar<Promocao>("promocao")).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}
export const lerPromocao = (id: string) => ler<Promocao>("promocao", id);
export const salvarPromocao = (p: Promocao) => gravar("promocao", p.id, p);
export async function apagarPromocao(p: Promocao) {
  if (p.artBlobId) await apagarBlob(p.artBlobId);
  if (p.produtoBlobId) await apagarBlob(p.produtoBlobId);
  await remover("promocao", p.id);
}

// ---------- Fundos ----------
export async function listarFundosEnviados(): Promise<FundoEnviado[]> {
  return (await listar<FundoEnviado>("fundo")).sort((a, b) => a.criadoEm - b.criadoEm);
}
export const salvarFundoEnviado = (f: FundoEnviado) => gravar("fundo", f.id, f);
export async function apagarFundoEnviado(f: FundoEnviado) {
  await apagarBlob(f.blobId);
  await remover("fundo", f.id);
}

// ---------- Mídias ----------
export async function listarMidias(): Promise<Midia[]> {
  return (await listar<Midia>("midia")).sort((a, b) => b.criadoEm - a.criadoEm);
}
export const salvarMidia = (m: Midia) => gravar("midia", m.id, m);
export async function apagarMidia(m: Midia) {
  await apagarBlob(m.blobId);
  await remover("midia", m.id);
}

// ---------- Encartes (Instagram) ----------
export async function listarEncartes(): Promise<Encarte[]> {
  return (await listar<Encarte>("encarte")).sort((a, b) => b.atualizadoEm - a.atualizadoEm);
}
export const lerEncarte = (id: string) => ler<Encarte>("encarte", id);
export async function salvarEncarte(e: Encarte) {
  await gravar("encarte", e.id, e);
}
export async function apagarEncarte(e: Encarte) {
  await remover("encarte", e.id);
}

const LOJA_PADRAO: DadosLoja = { telefone: "", endereco: "", instagram: "" };

// ---------- Configurações ----------
const CONFIG_PADRAO: Config = {
  logoBrancaBlobId: null, logoPretaBlobId: null, fundoAleatorio: true, ultimoLayout: null, apresentacaoAtiva: null,
  audio: AUDIO_PADRAO,
  loja: LOJA_PADRAO,
};
export async function lerConfig(): Promise<Config> {
  const c = { ...CONFIG_PADRAO, ...((await ler<Config>("config", "geral")) ?? {}) };
  return { ...c, audio: { ...AUDIO_PADRAO, ...c.audio }, loja: { ...LOJA_PADRAO, ...c.loja } };
}
/** Salva só os campos informados (não sobrescreve o resto). */
export async function salvarConfig(patch: Partial<Config>) {
  const atual = await lerConfig();
  await gravar("config", "geral", { ...atual, ...patch });
}

// ---------- Apresentações ----------
export async function listarApresentacoes(): Promise<Apresentacao[]> {
  return (await listar<Apresentacao>("apresentacao")).sort((a, b) => a.criadoEm - b.criadoEm);
}
export const lerApresentacao = (id: string) => ler<Apresentacao>("apresentacao", id);
export const salvarApresentacao = (a: Apresentacao) => gravar("apresentacao", a.id, a);
export async function apagarApresentacao(a: Apresentacao) {
  await remover("apresentacao", a.id);
  await remover("publicado", a.id);
}
export async function publicarApresentacao(a: Apresentacao): Promise<Apresentacao> {
  const pub = montarPublicado(a, await listarPromocoes(), await listarMidias());
  await gravar("publicado", a.id, pub);
  const nova = { ...a, publicadoEm: pub.versao };
  await salvarApresentacao(nova);
  return nova;
}

// ---------- TVs (painel) ----------
type LinhaTv = {
  id: string; nome: string; vinculada: boolean; apresentacao_id: string | null;
  comando: Tv["comando"]; info: Tv["info"]; visto_em: string;
};
const paraTv = (l: LinhaTv): Tv => ({
  id: l.id, nome: l.nome, vinculada: l.vinculada, apresentacaoId: l.apresentacao_id,
  comando: l.comando, info: l.info ?? {}, vistoEm: new Date(l.visto_em).getTime(),
});
export async function listarTvs(): Promise<Tv[]> {
  const { data, error } = await supabase
    .from("tvs").select("id,nome,vinculada,apresentacao_id,comando,info,visto_em")
    .eq("vinculada", true).order("criado_em");
  erro(error);
  return (data as LinhaTv[]).map(paraTv);
}
export async function vincularTv(codigo: string, nome: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("tv_vincular", { p_codigo: codigo.trim(), p_nome: nome });
  erro(error);
  return data === true;
}
export async function atualizarTv(id: string, patch: { nome?: string; apresentacaoId?: string | null }) {
  const linha: Record<string, unknown> = {};
  if (patch.nome !== undefined) linha.nome = patch.nome;
  if (patch.apresentacaoId !== undefined) linha.apresentacao_id = patch.apresentacaoId;
  const { error } = await supabase.from("tvs").update(linha).eq("id", id);
  erro(error);
}
export async function comandarTv(id: string, acao: AcaoTv) {
  const { data, error } = await supabase.from("tvs").select("comando").eq("id", id).single();
  erro(error);
  const seq = ((data?.comando as Tv["comando"])?.seq ?? 0) + 1;
  const r = await supabase.from("tvs").update({ comando: { seq, acao } }).eq("id", id);
  erro(r.error);
}
export async function apagarTv(id: string) {
  const { error } = await supabase.from("tvs").delete().eq("id", id);
  erro(error);
}

// ---------- TV (player) ----------
const CHAVE_TV = "mtv_tv";
function lerTokenTv(): { id: string; token: string } | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_TV) ?? "null");
  } catch {
    return null;
  }
}
async function registrarTv() {
  const { data, error } = await supabase.rpc("tv_registrar");
  erro(error);
  localStorage.setItem(CHAVE_TV, JSON.stringify({ id: data.id, token: data.token }));
  return data as { id: string; token: string; codigo: string };
}
export async function estadoTv(info: Tv["info"]): Promise<EstadoTv> {
  let t = lerTokenTv();
  if (!t) t = await registrarTv();
  let { data, error } = await supabase.rpc("tv_estado", { p_token: t.token, p_info: info });
  erro(error);
  if (!data?.existe) {
    // a TV foi removida no painel: pede um código novo
    t = await registrarTv();
    ({ data, error } = await supabase.rpc("tv_estado", { p_token: t.token, p_info: info }));
    erro(error);
  }
  if (!data.vinculada) return { tipo: "aguardando", codigo: data.codigo };
  return {
    tipo: "ok", nome: data.nome, publicado: (data.publicado as Publicado) ?? null, comando: data.comando,
    audio: { ...AUDIO_PADRAO, ...((data.audio as ConfigAudio | null) ?? {}) },
  };
}

/** Baixa o arquivo e guarda no cache do aparelho (funciona sem internet depois). */
export async function baixarArquivo(caminho: string): Promise<Blob | null> {
  const url = urlPublica(caminho);
  try {
    const cache = await caches.open("mercado-tv-midia");
    const salvo = await cache.match(url);
    if (salvo) return salvo.blob();
    const r = await fetch(url);
    if (!r.ok) return null;
    await cache.put(url, r.clone());
    return r.blob();
  } catch {
    try {
      const r = await fetch(url);
      return r.ok ? r.blob() : null;
    } catch {
      return null;
    }
  }
}

// ---------- Sessão ----------
export async function usuarioAtual(): Promise<{ email: string } | null> {
  const { data } = await supabase.auth.getSession();
  const email = data.session?.user.email ?? "";
  return data.session ? { email: email.replace(`@${DOMINIO_USUARIOS}`, "") } : null;
}
// Login por nome de usuário: "newrosert81" vira "newrosert81@mercadotv.app" por baixo dos panos.
export const DOMINIO_USUARIOS = "mercadotv.app";
export const emailDoUsuario = (u: string) => (u.includes("@") ? u : `${u.toLowerCase()}@${DOMINIO_USUARIOS}`);

export async function entrar(usuario: string, senha: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: emailDoUsuario(usuario.trim()), password: senha });
  if (!error) return null;
  return error.message.includes("Invalid login") ? "Usuário ou senha incorretos." : error.message;
}
export async function sair() {
  await supabase.auth.signOut();
}
export function aoMudarSessao(cb: () => void) {
  const { data } = supabase.auth.onAuthStateChange(() => cb());
  return () => data.subscription.unsubscribe();
}

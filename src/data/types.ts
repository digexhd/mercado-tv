// Tipos de dados do sistema (iguais no modo demonstração e na nuvem).
// Campos "...BlobId" guardam o identificador do arquivo: no modo demo é a
// chave no navegador; na nuvem é o caminho no armazenamento do Supabase.

export interface Promocao {
  id: string;
  nome: string;
  preco: number; // em centavos
  precoAnterior: number | null; // em centavos
  unidade: string; // "", "kg", "un", "pct"...
  etiqueta: string; // "" = sem etiqueta
  produtoBlobId: string | null; // imagem do produto
  fundoId: string;
  layout: number; // índice do layout (0..N-1)
  escala: number; // 1 = tamanho automático
  duracao: number; // segundos
  artBlobId: string | null; // arte final renderizada (JPEG 1920x1080)
  criadoEm: number;
  atualizadoEm: number;
}

export interface FundoEnviado {
  id: string; // "up_..."
  nome: string;
  blobId: string;
  criadoEm: number;
}

export interface Midia {
  id: string;
  tipo: "imagem" | "video" | "audio";
  nome: string;
  blobId: string;
  duracao: number | null; // segundos (vídeo/áudio)
  bytes: number;
  criadoEm: number;
}

export interface ItemApresentacao {
  id: string;
  tipo: "promocao" | "imagem" | "video";
  refId: string; // id da promoção ou da mídia
  duracao: number; // segundos (vídeo: ignorado, usa a duração do vídeo)
  comAudio: boolean; // só para vídeo
  ajuste: "cobrir" | "conter"; // só para imagem livre
}

export interface Apresentacao {
  id: string;
  nome: string;
  itens: ItemApresentacao[];
  criadoEm: number;
  atualizadoEm: number;
  publicadoEm: number | null;
}

/** O que a TV recebe: uma "foto" da apresentação no momento da publicação. */
export interface SlidePublicado {
  id: string;
  tipo: "imagem" | "video";
  arquivo: string; // blobId / caminho
  duracao: number;
  comAudio: boolean;
  ajuste: "cobrir" | "conter";
}
export interface Publicado {
  apresentacaoId: string;
  nome: string;
  versao: number;
  slides: SlidePublicado[];
}

export interface Config {
  logoBrancaBlobId: string | null;
  logoPretaBlobId: string | null;
  fundoAleatorio: boolean; // nova promoção já começa com fundo sorteado
  ultimoLayout: number | null;
  apresentacaoAtiva: string | null;
  audio: ConfigAudio;
  loja: DadosLoja;
}

/** Dados que aparecem no rodapé dos encartes. */
export interface DadosLoja {
  telefone: string;
  endereco: string;
  instagram: string;
}

// ---------- Encarte para Instagram ----------
export type FormatoEncarte = "feed" | "story" | "quadrado";

export interface ItemEncarte {
  id: string;
  nome: string;
  preco: number; // centavos
  precoAnterior: number | null;
  unidade: string;
  imagemBlobId: string | null;
  escala: number; // 1 = automático
}

export interface Encarte {
  id: string;
  titulo: string;
  tema: string; // id do tema
  fundoId: string | null; // fundo enviado (opcional) no lugar do fundo do tema
  estilo: "cartoes" | "solto"; // produtos em cartões brancos ou soltos no fundo
  validadeDe: string; // "2026-12-18" ou ""
  validadeAte: string;
  itens: ItemEncarte[];
  criadoEm: number;
  atualizadoEm: number;
}

/** Uma música da playlist de fundo: arquivo enviado ou link do YouTube. */
export interface Faixa {
  id: string;
  tipo: "arquivo" | "youtube";
  nome: string;
  arquivo?: string; // blobId / caminho (tipo arquivo)
  youtubeId?: string; // id do vídeo (tipo youtube)
  youtubeLista?: string; // id da playlist do YouTube (opcional)
}

export interface ConfigAudio {
  ativo: boolean;
  faixas: Faixa[];
  aleatorio: boolean;
  volumeMusica: number; // 0..100
  volumeVideo: number; // 0..100
  duranteVideo: "abaixar" | "pausar";
  volumeDuranteVideo: number; // 0..100 (se "abaixar")
  fadeOut: number; // segundos
  fadeIn: number; // segundos
}

export const AUDIO_PADRAO: ConfigAudio = {
  ativo: true,
  faixas: [],
  aleatorio: false,
  volumeMusica: 60,
  volumeVideo: 100,
  duranteVideo: "abaixar",
  volumeDuranteVideo: 0,
  fadeOut: 1.5,
  fadeIn: 2,
};

export type AcaoTv = "pausar" | "retomar" | "reiniciar" | "recarregar";
export interface ComandoTv {
  seq: number;
  acao: AcaoTv | null;
}
export interface Tv {
  id: string;
  nome: string;
  vinculada: boolean;
  apresentacaoId: string | null; // null = usa a ativa geral
  comando: ComandoTv;
  info: { estado?: string; slide?: number; total?: number; versao?: number };
  vistoEm: number;
}

export const ETIQUETAS = [
  "OFERTA!",
  "PROMOÇÃO!",
  "IMPERDÍVEL!",
  "OFERTA DA SEMANA!",
  "MENOR PREÇO!",
];

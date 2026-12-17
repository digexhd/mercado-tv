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
}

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

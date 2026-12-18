// Escolhe onde os dados ficam:
// - com VITE_SUPABASE_URL e VITE_SUPABASE_KEY definidos (arquivo .env) → nuvem
// - sem eles → modo demonstração (só neste navegador)
import * as local from "./db";
import * as cloud from "./cloud";

const NUVEM = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_KEY);
const impl: Omit<typeof local, "MODO"> & { MODO: "demo" | "nuvem" } = NUVEM ? cloud : local;

export type { EstadoTv } from "./db";
export const {
  MODO, LIMITE_ARQUIVO, novoId,
  salvarBlob, lerBlob, apagarBlob, baixarArquivo,
  listarPromocoes, lerPromocao, salvarPromocao, apagarPromocao,
  listarFundosEnviados, salvarFundoEnviado, apagarFundoEnviado,
  listarMidias, salvarMidia, apagarMidia,
  lerConfig, salvarConfig,
  listarApresentacoes, lerApresentacao, salvarApresentacao, apagarApresentacao, publicarApresentacao,
  listarTvs, vincularTv, atualizarTv, comandarTv, apagarTv, estadoTv,
  listarEncartes, lerEncarte, salvarEncarte, apagarEncarte,
  usuarioAtual, entrar, sair, aoMudarSessao,
} = impl;

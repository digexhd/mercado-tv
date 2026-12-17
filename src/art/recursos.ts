// Carrega fundos (padrão + enviados), logos e configurações para as telas.
import { FUNDOS_PADRAO, type Fundo, fundoDeImagem, H, W } from "./backgrounds";
import { carregarImagem, type Desenhavel } from "./image";
import { lerBlob, lerConfig, listarFundosEnviados } from "../data/api";
import type { Config } from "../data/types";

export interface Recursos {
  fundos: Fundo[];
  logoBranca: Desenhavel | null;
  logoPreta: Desenhavel | null;
  config: Config;
}

async function imagemDoBlob(id: string | null) {
  if (!id) return null;
  const b = await lerBlob(id);
  return b ? carregarImagem(b) : null;
}

export async function carregarRecursos(): Promise<Recursos> {
  const config = await lerConfig();
  const enviados = await listarFundosEnviados();
  const fundosEnv: Fundo[] = [];
  for (const f of enviados) {
    const img = await imagemDoBlob(f.blobId);
    if (img) fundosEnv.push(fundoDeImagem(f.id, f.nome, img));
  }
  return {
    fundos: [...FUNDOS_PADRAO, ...fundosEnv],
    logoBranca: await imagemDoBlob(config.logoBrancaBlobId),
    logoPreta: await imagemDoBlob(config.logoPretaBlobId),
    config,
  };
}

const cacheMiniaturas = new Map<string, string>();
/** Miniatura (dataURL) de um fundo, para os seletores. */
export function miniaturaFundo(f: Fundo): string {
  const c0 = cacheMiniaturas.get(f.id);
  if (c0) return c0;
  const grande = document.createElement("canvas");
  grande.width = W;
  grande.height = H;
  f.desenhar(grande.getContext("2d")!);
  const p = document.createElement("canvas");
  p.width = 320;
  p.height = 180;
  p.getContext("2d")!.drawImage(grande, 0, 0, 320, 180);
  const url = p.toDataURL("image/jpeg", 0.8);
  cacheMiniaturas.set(f.id, url);
  return url;
}
export const limparMiniatura = (id: string) => cacheMiniaturas.delete(id);

/** Sorteia um item diferente do anterior (quando possível). */
export function sortear<T>(lista: T[], evitar?: T): T {
  const opcoes = lista.length > 1 ? lista.filter((x) => x !== evitar) : lista;
  return opcoes[Math.floor(Math.random() * opcoes.length)];
}

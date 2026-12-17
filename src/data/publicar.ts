// Monta a "foto" da apresentação que a TV vai tocar.
import type { Apresentacao, Midia, Promocao, Publicado, SlidePublicado } from "./types";

export function montarPublicado(a: Apresentacao, promos: Promocao[], midias: Midia[]): Publicado {
  const slides: SlidePublicado[] = [];
  for (const it of a.itens) {
    if (it.tipo === "promocao") {
      const p = promos.find((x) => x.id === it.refId);
      if (!p?.artBlobId) continue;
      slides.push({ id: it.id, tipo: "imagem", arquivo: p.artBlobId, duracao: it.duracao, comAudio: false, ajuste: "cobrir" });
    } else {
      const m = midias.find((x) => x.id === it.refId);
      if (!m) continue;
      slides.push({
        id: it.id,
        tipo: it.tipo,
        arquivo: m.blobId,
        duracao: it.tipo === "video" ? Math.ceil(m.duracao ?? it.duracao) : it.duracao,
        comAudio: it.tipo === "video" && it.comAudio,
        ajuste: it.ajuste,
      });
    }
  }
  return { apresentacaoId: a.id, nome: a.nome, versao: Date.now(), slides };
}

/** Duração total em segundos (para mostrar no painel). */
export function duracaoTotal(a: Apresentacao, midias: Midia[]): number {
  return a.itens.reduce((s, it) => {
    if (it.tipo === "video") return s + Math.ceil(midias.find((m) => m.id === it.refId)?.duracao ?? 0);
    return s + it.duracao;
  }, 0);
}

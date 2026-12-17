// URLs temporárias para mostrar imagens salvas no painel (com cache em memória).
import { useEffect, useState } from "react";
import { lerBlob } from "./api";

const cache = new Map<string, Promise<string | null>>();

export function urlDoArquivo(id: string | null | undefined): Promise<string | null> {
  if (!id) return Promise.resolve(null);
  let p = cache.get(id);
  if (!p) {
    p = lerBlob(id).then((b) => (b ? URL.createObjectURL(b) : null)).catch(() => null);
    cache.set(id, p);
  }
  return p;
}

export function useArquivo(id: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    urlDoArquivo(id).then((u) => vivo && setUrl(u));
    return () => {
      vivo = false;
    };
  }, [id]);
  return url;
}

/** Lê a duração (segundos) de um arquivo de vídeo ou áudio. */
export function duracaoDoArquivo(arq: Blob, tipo: "video" | "audio"): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(tipo);
    const url = URL.createObjectURL(arq);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(el.duration) ? el.duration : 0);
    };
    el.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    el.src = url;
  });
}

export function formatarDuracao(s: number) {
  s = Math.round(s);
  const m = Math.floor(s / 60);
  return m ? `${m}min ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}

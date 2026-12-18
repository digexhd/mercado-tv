// Ícones de linha (traço 2px), no estilo Lucide (licença ISC).
const P: Record<string, string> = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  etiqueta: "M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z M7.5 7.5h.01",
  slides: "M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z M10 9l5 3-5 3z",
  tv: "M2 9a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z M17 2l-5 5-5-5",
  encarte: "M4 4h16v16H4z M4 9h16 M9 13h2 M13 13h2 M9 16h2 M13 16h2",
  paleta: "M12 22a10 10 0 1 1 10-10c0 2.2-1.8 3-3.5 3H16a2 2 0 0 0-1.4 3.4A2 2 0 0 1 13 22z M7.5 10.5h.01 M10.5 7h.01 M15 7.5h.01 M17 11h.01",
  musica: "M9 18V5l12-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  sair: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9",
  mais: "M12 5v14 M5 12h14",
  editar: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  copiar: "M8 8h12v12H8z M4 16V4h12",
  lixo: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6",
  subir: "M12 19V5 M5 12l7-7 7 7",
  descer: "M12 5v14 M19 12l-7 7-7-7",
  fechar: "M18 6 6 18 M6 6l12 12",
  baixar: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  enviar: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M17 8l-5-5-5 5 M12 3v12",
  compartilhar: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M16 6l-4-4-4 4 M12 2v13",
  play: "M6 4l14 8-14 8z",
  pausa: "M7 4h3v16H7z M14 4h3v16h-3z",
  reiniciar: "M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5",
  atualizar: "M21 12a9 9 0 0 1-15.5 6.3L3 16 M3 21v-5h5 M3 12A9 9 0 0 1 18.5 5.7L21 8 M21 3v5h-5",
  check: "M20 6 9 17l-5-5",
  foto: "M3 5h18v14H3z M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z M21 15l-5-5L5 19",
  video: "M3 6h12v12H3z M15 10l6-4v12l-6-4",
  dado: "M4 4h16v16H4z M8.5 8.5h.01 M15.5 8.5h.01 M12 12h.01 M8.5 15.5h.01 M15.5 15.5h.01",
  transmitir: "M2 16a6 6 0 0 1 6 6 M2 12a10 10 0 0 1 10 10 M2 20h.01 M20 4H4a2 2 0 0 0-2 2v2 M14 20h6a2 2 0 0 0 2-2V6",
  voltar: "M19 12H5 M12 19l-7-7 7-7",
  arrastar: "M9 5h.01 M9 12h.01 M9 19h.01 M15 5h.01 M15 12h.01 M15 19h.01",
  camera: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  link: "M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7",
  relogio: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2",
  externo: "M15 3h6v6 M10 14 21 3 M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
};

export type NomeIcone = keyof typeof P;

export function Icone({ nome, tam = 18, className }: { nome: string; tam?: number; className?: string }) {
  const d = P[nome] ?? P.mais;
  const preenchido = nome === "play" || nome === "pausa";
  return (
    <svg
      className={className ? `icone ${className}` : "icone"}
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill={preenchido ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={preenchido ? 0 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {d.split(" M").map((seg, i) => (
        <path key={i} d={i ? "M" + seg : seg} />
      ))}
    </svg>
  );
}

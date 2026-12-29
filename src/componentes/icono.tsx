const TRAZOS = {
  pesa: <path d="M3 9.5v5M6 6.5v11M18 6.5v11M21 9.5v5M6 12h12" />,
  calendario: (
    <>
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </>
  ),
  ajustes: (
    <>
      <path d="M4 7h8M18 7h2M4 17h2M12 17h8" />
      <circle cx="15" cy="7" r="2.5" />
      <circle cx="9" cy="17" r="2.5" />
    </>
  ),
  llama: (
    <path d="M12 3c.4 3.2 5.5 5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.2 1.1-3.7 2.3-5 .2 1.5.9 2.3 1.8 2.5C10.3 8.2 10.7 5.2 12 3z" />
  ),
  chulo: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  equis: <path d="M7 7l10 10M17 7L7 17" />,
  gota: <path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z" />,
  menos: <path d="M5 12h14" />,
  mas: <path d="M5 12h14M12 5v14" />,
  abajo: <path d="M5 9l7 7 7-7" />,
  arriba: <path d="M12 19V5M6 11l6-6 6 6" />,
  derecha: <path d="M9 5l7 7-7 7" />,
  izquierda: <path d="M15 5l-7 7 7 7" />,
  mover: <path d="M5 9h14M5 15h14" />,
  cambiar: <path d="M4 8h15l-4-4M20 16H5l4 4" />,
  archivar: <path d="M4 5h16v4H4zM6 9v10h12V9M10 13h4" />,
  alerta: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5M12 16h.01" />
    </>
  ),
  reloj: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  campana: <path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7M10 20a2.2 2.2 0 0 0 4 0" />,
  progreso: <path d="M4 20h16M4 15l5-5 4 3 7-8" />,
  cuerpo: (
    <>
      <circle cx="12" cy="6" r="2.5" />
      <path d="M5 11c4.5 1 9.5 1 14 0M9.5 11.7V20M14.5 11.7V20M9.5 15.5h5" />
    </>
  ),
  trofeo: <path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5a3.5 3.5 0 0 0 4 4M16 6h3.5a3.5 3.5 0 0 1-4 4M12 14v6M8.5 20h7" />,
  descargar: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  chinche: <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />,
  lapiz: <path d="M4 20l1-4.5L16 4.5a2.1 2.1 0 0 1 3 3L8.5 19z" />,
  recargar: <path d="M18.6 14.5a7 7 0 1 1-1.65-7.45L20 10M20 5v5h-5" />,
  deshacer: <path d="M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3" />,
  sinRed: (
    <path d="M4 4l16 16M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 4.5-2.4M19 12.5a10 10 0 0 0-5-2.7M12 20h.01" />
  ),
  salir: <path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  ojo: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  ojoTachado: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 20L20 4" />
    </>
  ),
};

export type NombreIcono = keyof typeof TRAZOS;

type Props = {
  nombre: NombreIcono;
  lado?: number;
  grosor?: number;
};

// Siempre va junto a un texto, así que los lectores de pantalla lo ignoran.
export function Icono({ nombre, lado = 24, grosor = 2 }: Props) {
  return (
    <svg
      aria-hidden="true"
      width={lado}
      height={lado}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {TRAZOS[nombre]}
    </svg>
  );
}

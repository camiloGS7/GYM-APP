import Link from "next/link";
import { Disco, NOMBRES_DE_ESTADO } from "@/componentes/disco";
import { Icono } from "@/componentes/icono";
import type { EstadoDia } from "@/lib/asistencia";
import { diaDeLaSemana, sumarMeses, type Fecha, type Mes } from "@/lib/fechas";
import { conMayuscula, escribirFecha, escribirMes, LETRAS_DE_LA_SEMANA, partesDelDia } from "@/lib/formato";
import type { Dia } from "@/lib/historial";
import estilos from "./historial.module.css";
import { rutaDelDia } from "./rutas";

type Props = {
  dias: Dia[]; // los del mes
  mes: Mes;
  meses: { primero: Mes; ultimo: Mes }; // hasta dónde se puede ir
  hoy: Fecha;
  abierto: Fecha | null;
  aLaVista: Fecha | null; // el que se ve al lado en escritorio: el abierto o el último que entrenaste
  alCambiarMes: (mes: Mes) => void;
};

export function Calendario({ dias, mes, meses, hoy, abierto, aLaVista, alCambiarMes }: Props) {
  return (
    <section className={estilos.calendario} aria-label="Calendario">
      <div className={estilos.mes}>
        <button
          type="button"
          className="pulsable"
          aria-label="Mes anterior"
          aria-disabled={mes === meses.primero}
          onClick={() => mes !== meses.primero && alCambiarMes(sumarMeses(mes, -1))}
        >
          <Icono nombre="izquierda" lado={20} grosor={2.5} />
        </button>
        <h2 aria-live="polite">{escribirMes(mes)}</h2>
        <button
          type="button"
          className="pulsable"
          aria-label="Mes siguiente"
          aria-disabled={mes === meses.ultimo}
          onClick={() => mes !== meses.ultimo && alCambiarMes(sumarMeses(mes, 1))}
        >
          <Icono nombre="derecha" lado={20} grosor={2.5} />
        </button>
      </div>

      <div className={estilos.letras} aria-hidden="true">
        {LETRAS_DE_LA_SEMANA.map((letra) => (
          <span key={letra}>{letra}</span>
        ))}
      </div>
      <ol className={estilos.dias}>
        {dias.map((dia, i) => (
          <li
            key={dia.fecha}
            style={i === 0 ? { gridColumnStart: diaDeLaSemana(dia.fecha) } : undefined}
            aria-current={dia.fecha === hoy ? "date" : undefined}
          >
            <Celda dia={dia} estaAbierto={dia.fecha === abierto} estaALaVista={dia.fecha === aLaVista} />
          </li>
        ))}
      </ol>

      <Leyenda dias={dias} />
    </section>
  );
}

// Se abren los días que hiciste y los que faltaste. En los demás no hay nada que ver.
const SE_ABREN: EstadoDia[] = ["hecho", "recuperado", "perdido", "recuperar"];

function Celda({ dia, estaAbierto, estaALaVista }: { dia: Dia; estaAbierto: boolean; estaALaVista: boolean }) {
  const { fecha, estado, nombre } = dia;
  const contenido = (
    <>
      <span className="oculto">
        {conMayuscula(escribirFecha(fecha))}: {nombre && `${nombre}, `}
        {NOMBRES_DE_ESTADO[estado]}
      </span>
      <span className={estilos.numero} aria-hidden="true">
        {partesDelDia(fecha).numero}
      </span>
      <Disco estado={estado} />
      <span className={`${estilos.nombre} solo-escritorio`} aria-hidden="true">
        {nombre}
      </span>
    </>
  );

  if (!SE_ABREN.includes(estado)) return <span className={estilos.celda}>{contenido}</span>;
  return (
    <Link
      href={rutaDelDia(fecha)}
      className={`${estilos.celda} pulsable`}
      aria-current={estaAbierto ? "page" : undefined}
      data-a-la-vista={estaALaVista || undefined}
    >
      {contenido}
    </Link>
  );
}

const MARCAS: [EstadoDia, string][] = [
  ["hecho", "Hecho"],
  ["recuperado", "Recuperado"],
  ["perdido", "Perdido"],
  ["descanso", "Descanso"],
];

function Leyenda({ dias }: { dias: Dia[] }) {
  const marcas = [...MARCAS];
  // Es poco común: solo ocupa sitio cuando hace falta.
  if (dias.some(({ estado }) => estado === "recuperar")) marcas.push(["recuperar", "Por recuperar"]);
  return (
    <ul className={estilos.leyenda} aria-label="Qué significa cada marca">
      {marcas.map(([estado, nombre]) => (
        <li key={estado}>
          <Disco estado={estado} />
          {nombre}
        </li>
      ))}
    </ul>
  );
}

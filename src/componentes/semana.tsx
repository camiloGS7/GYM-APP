import type { DiaSemana, EstadoDia } from "@/lib/asistencia";
import { conMayuscula, partesDelDia } from "@/lib/formato";
import { Icono } from "./icono";
import estilos from "./semana.module.css";

// Lo que oye quien usa un lector de pantalla
const NOMBRES: Record<EstadoDia, string> = {
  hecho: "hecho",
  recuperado: "recuperado",
  perdido: "perdido",
  recuperar: "por recuperar",
  hoy: "por hacer",
  futuro: "programado",
  descanso: "descanso",
  "sin-datos": "sin rutina todavía",
};

type Props = { dias: DiaSemana[]; hoy: string };

export function Semana({ dias, hoy }: Props) {
  return (
    <ol className={estilos.semana} aria-label="Tu semana">
      {dias.map(({ fecha, estado }) => {
        const { nombre, letra, numero } = partesDelDia(fecha);
        return (
          <li key={fecha} className={estilos.dia} aria-current={fecha === hoy ? "date" : undefined}>
            <span className="oculto">
              {conMayuscula(nombre)} {numero}: {NOMBRES[estado]}
            </span>
            <span className={estilos.letra} aria-hidden="true">
              {letra}
            </span>
            <span className={estilos.disco} data-estado={estado} aria-hidden="true">
              <Contenido estado={estado} numero={numero} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// El estado no depende solo del color: cada uno tiene su dibujo.
function Contenido({ estado, numero }: { estado: EstadoDia; numero: number }) {
  if (estado === "hecho" || estado === "recuperado") return <Icono nombre="chulo" grosor={3} />;
  if (estado === "perdido") return <Icono nombre="equis" grosor={2.5} />;
  if (estado === "descanso") return <span className={estilos.punto} />;
  return numero;
}

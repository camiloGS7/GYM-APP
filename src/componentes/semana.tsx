import type { DiaSemana } from "@/lib/asistencia";
import { conMayuscula, partesDelDia } from "@/lib/formato";
import { Disco, NOMBRES_DE_ESTADO } from "./disco";
import estilos from "./semana.module.css";

type Props = { dias: DiaSemana[]; hoy: string };

export function Semana({ dias, hoy }: Props) {
  return (
    <ol className={estilos.semana} aria-label="Tu semana">
      {dias.map(({ fecha, estado }) => {
        const { nombre, letra, numero } = partesDelDia(fecha);
        return (
          <li key={fecha} className={estilos.dia} aria-current={fecha === hoy ? "date" : undefined}>
            <span className="oculto">
              {conMayuscula(nombre)} {numero}: {NOMBRES_DE_ESTADO[estado]}
            </span>
            <span className={estilos.letra} aria-hidden="true">
              {letra}
            </span>
            <Disco estado={estado}>{numero}</Disco>
          </li>
        );
      })}
    </ol>
  );
}

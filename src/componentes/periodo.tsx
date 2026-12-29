import { Icono } from "./icono";
import estilos from "./periodo.module.css";

type Props = {
  que: "Mes" | "Semana";
  titulo: string;
  hayAnterior: boolean;
  haySiguiente: boolean;
  alCambiar: (cuantos: -1 | 1) => void;
};

// Un título con botones para ir al periodo anterior y al siguiente
export function Periodo({ que, titulo, hayAnterior, haySiguiente, alCambiar }: Props) {
  return (
    <div className={estilos.periodo}>
      <button
        type="button"
        className="pulsable"
        aria-label={`${que} anterior`}
        aria-disabled={!hayAnterior}
        onClick={() => hayAnterior && alCambiar(-1)}
      >
        <Icono nombre="izquierda" lado={20} grosor={2.5} />
      </button>
      <h2 aria-live="polite">{titulo}</h2>
      <button
        type="button"
        className="pulsable"
        aria-label={`${que} siguiente`}
        aria-disabled={!haySiguiente}
        onClick={() => haySiguiente && alCambiar(1)}
      >
        <Icono nombre="derecha" lado={20} grosor={2.5} />
      </button>
    </div>
  );
}

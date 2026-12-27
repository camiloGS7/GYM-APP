import { Contador } from "@/componentes/contador";
import { LIMITES, type Objetivo } from "@/lib/rutina";

function rango([minimo, maximo]: readonly [number, number]) {
  return Array.from({ length: maximo - minimo + 1 }, (_, i) => minimo + i);
}

const SERIES = rango(LIMITES.series);
const REPETICIONES = rango(LIMITES.repeticiones);

type Props = { objetivo: Objetivo; alCambiar: (parte: Partial<Objetivo>) => void };

// Cuántas series y entre cuántas repeticiones. El mínimo y el máximo se empujan: si subes el mínimo
// por encima del máximo, el máximo sube con él.
export function CamposObjetivo({ objetivo: { series, repsMin, repsMax }, alCambiar }: Props) {
  return (
    <>
      <Contador nombre="Series" valor={series} valores={SERIES} alCambiar={(nuevo) => alCambiar({ series: nuevo })} />
      <Contador
        nombre="Repeticiones mínimas"
        valor={repsMin}
        valores={REPETICIONES}
        alCambiar={(minimo) => alCambiar({ repsMin: minimo, repsMax: Math.max(minimo, repsMax) })}
      />
      <Contador
        nombre="Repeticiones máximas"
        valor={repsMax}
        valores={REPETICIONES}
        alCambiar={(maximo) => alCambiar({ repsMin: Math.min(repsMin, maximo), repsMax: maximo })}
      />
    </>
  );
}

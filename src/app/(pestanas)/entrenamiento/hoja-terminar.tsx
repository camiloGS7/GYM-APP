import { Hoja, type PropsHoja } from "@/componentes/hoja";
import { contarSeries, type Entrenamiento } from "@/lib/entrenamiento";
import { plural, unirConY } from "@/lib/formato";
import estilos from "./hojas.module.css";

type Props = Pick<PropsHoja, "abierta" | "alCerrar"> & { entrenamiento: Entrenamiento; alTerminar: () => void };

export function HojaTerminar({ entrenamiento, alTerminar, ...hoja }: Props) {
  const [pregunta, consecuencia] = preguntar(entrenamiento);
  return (
    <Hoja {...hoja} titulo={pregunta}>
      <p className="apoyo">{consecuencia}</p>
      <div className={estilos.botones}>
        {contarSeries(entrenamiento).hechas > 0 && (
          <button type="button" className="boton pulsable" onClick={alTerminar}>
            Terminar entrenamiento
          </button>
        )}
        <button type="button" className="boton secundario pulsable" onClick={hoja.alCerrar}>
          Seguir entrenando
        </button>
      </div>
    </Hoja>
  );
}

function preguntar(entrenamiento: Entrenamiento) {
  const { ejercicios, despues } = entrenamiento;
  const { hechas, total } = contarSeries(entrenamiento);
  if (hechas === 0) return ["Aún no has confirmado series", "El día cuenta cuando confirmas al menos una."];
  if (hechas === total) {
    return [`Hiciste ${plural(total, "serie")}`, "Si hace falta, corrige alguna antes de terminar."];
  }

  const pregunta = `¿Terminar con ${hechas} de ${plural(total, "serie")}?`;
  const dejados = ejercicios.filter(({ id }) => despues.includes(id)).map(({ nombre }) => nombre);
  if (dejados.length === 0) {
    return [pregunta, "El día ya cuenta para tu racha. Las que faltan quedan sin hacer."];
  }
  const faltan = `Falta${dejados.length > 1 ? "n" : ""} ${unirConY(dejados)}, que dejaste para después.`;
  return [pregunta, `${faltan} Si terminas ahora, el día ya cuenta para tu racha.`];
}

import { Hoja, type PropsHoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import {
  siguienteSiPospones,
  sustitutosDe,
  type Accion,
  type EjercicioConocido,
  type Entrenamiento,
} from "@/lib/entrenamiento";
import { escribirSerie, plural } from "@/lib/formato";
import estilos from "./hojas.module.css";

type Props = Omit<PropsHoja, "titulo" | "children"> & {
  entrenamiento: Entrenamiento;
  alternativas: EjercicioConocido[];
  despachar: (accion: Accion) => void;
};

// Para cuando la máquina está ocupada: vuelves más tarde o haces otro.
export function HojaCambiar({ entrenamiento, alternativas, despachar, ...hoja }: Props) {
  const { nombre, series, hechas } = entrenamiento.ejercicios[entrenamiento.actual];
  const siguiente = siguienteSiPospones(entrenamiento);
  const sustitutos = sustitutosDe(entrenamiento, alternativas);

  function elegir(accion: Accion) {
    despachar(accion);
    hoja.alCerrar();
  }

  return (
    <Hoja {...hoja} titulo={`Cambiar ${nombre}`}>
      <p className="apoyo">Solo por hoy. Tu rutina no cambia.</p>
      {siguiente && (
        <button
          type="button"
          className={`${estilos.despues} pulsable`}
          onClick={() => elegir({ tipo: "posponer" })}
        >
          <Icono nombre="reloj" />
          <span className={estilos.textos}>
            Dejar para después
            <span className="apoyo">Sigues con {siguiente.nombre} y luego vuelves</span>
          </span>
        </button>
      )}

      <h3 className={estilos.grupo}>Hacer otro {dondeHacerlo(hechas.length, series - hechas.length)}</h3>
      {sustitutos.length > 0 ? (
        <ul className={estilos.lista}>
          {sustitutos.map((ejercicio) => (
            <li key={ejercicio.id}>
              <button
                type="button"
                className={`${estilos.opcion} pulsable`}
                onClick={() => elegir({ tipo: "cambiar", por: ejercicio })}
              >
                <span className={estilos.textos}>
                  {ejercicio.nombre}
                  <span className="apoyo">
                    {ejercicio.anteriores.length > 0
                      ? `Última vez ${escribirSerie(ejercicio.anteriores[0])}`
                      : "Aún no lo has hecho"}
                  </span>
                </span>
                <Icono nombre="derecha" lado={20} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${estilos.vacia} apoyo`}>
          Aún no tienes otro ejercicio para este músculo. Créalo en Ajustes y saldrá aquí.
        </p>
      )}

      <button type="button" className="boton secundario pulsable" onClick={hoja.alCerrar}>
        Seguir con {nombre}
      </button>
    </Hoja>
  );
}

function dondeHacerlo(hechas: number, faltan: number) {
  if (hechas === 0) return "en su lugar";
  return faltan === 1 ? "en la serie que falta" : `en las ${plural(faltan, "serie")} que faltan`;
}

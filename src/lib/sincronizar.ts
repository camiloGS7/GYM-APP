import { porEnviar, type Cola } from "./cola";
import { aplicar, type Cambio, type Entrenamiento } from "./entrenamiento";
import { esElMismoDia, type Hoy } from "./hoy";

// El entrenamiento que tienes abierto y su día
export type EnCurso = { hoy: Hoy; entrenamiento: Entrenamiento };

// Qué queda abierto cuando llegan datos de la base. Manda la base, y encima van los cambios que todavía no
// le han llegado: así ves lo que hiciste en otro dispositivo sin perder lo de este.
export function sincronizar(enCurso: EnCurso | null, cola: Cola, hoy: Hoy): EnCurso | null {
  const abierto = enCurso && esElMismoDia(enCurso.hoy, hoy) ? enCurso.entrenamiento : null;

  if (!abierto && !hoy.entrenamiento) {
    // Es de otro día. Si pasaste de medianoche entrenando, sigues; si te fuiste sin terminar, ya no.
    return enCurso && !quedoAbandonado(enCurso.entrenamiento, hoy.leidoEn) ? enCurso : null;
  }
  // Se leyó antes de guardar tu último cambio: aquí hay más que allá.
  if (abierto && hoy.leidoEn < cola.guardadoEn) return { hoy, entrenamiento: abierto };

  const entrenamiento = juntar(hoy.entrenamiento, abierto, porEnviar(cola, hoy.fecha));
  return entrenamiento && { hoy, entrenamiento };
}

function juntar(guardado: Entrenamiento | null, abierto: Entrenamiento | null, pendientes: Cambio[]) {
  const inicio = guardado ?? (abierto && sinSeries(abierto)); // en la base no hay: las quitaste en otro dispositivo
  if (!inicio) return null;
  const junto = pendientes.reduce(aplicar, inicio);
  if (!abierto) return junto;

  // Sigues en el mismo ejercicio y corrigiendo la misma serie, aunque hayan cambiado de posición.
  const { id, hechas } = abierto.ejercicios[abierto.actual];
  const actual = junto.ejercicios.findIndex((ejercicio) => ejercicio.id === id);
  if (actual < 0) return junto;
  const corregida = abierto.corrigiendo === null ? null : hechas[abierto.corrigiendo].id;
  const posicion = junto.ejercicios[actual].hechas.findIndex((serie) => serie.id === corregida);
  return { ...junto, actual, corrigiendo: posicion < 0 ? null : posicion };
}

function sinSeries(entrenamiento: Entrenamiento): Entrenamiento {
  const ejercicios = entrenamiento.ejercicios.map((ejercicio) => ({ ...ejercicio, hechas: [] }));
  return { ...entrenamiento, ejercicios };
}

const PAUSA_MAXIMA = 4 * 60 * 60 * 1000;

function quedoAbandonado({ iniciadoEn, ejercicios }: Entrenamiento, ahora: number) {
  const horas = [iniciadoEn, ...ejercicios.flatMap(({ hechas }) => hechas.map((serie) => serie.confirmadaEn))];
  const ultima = Math.max(...horas.map((hora) => (hora === null ? 0 : Date.parse(hora))));
  return ahora - ultima > PAUSA_MAXIMA;
}

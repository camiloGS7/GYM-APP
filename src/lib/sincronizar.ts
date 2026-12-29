import { porEnviar, type Cola } from "./cola";
import {
  aplicar,
  contarSeries,
  empezar,
  estaCompleto,
  siguientePendiente,
  type Cambio,
  type Entrenamiento,
} from "./entrenamiento";
import { esElMismoDia, type Hoy } from "./hoy";
import type { Recuerdo } from "./recuerdo";

// El entrenamiento que tienes abierto y su día
export type EnCurso = { hoy: Hoy; entrenamiento: Entrenamiento };

// Lo que estaba abierto la última vez, si todavía vale. Si le falta algo por enviar, vale siempre: la base no
// lo tiene completo.
export function retomar({ enCurso, envios }: Pick<Recuerdo, "enCurso" | "envios">, ahora: number): EnCurso | null {
  if (!enCurso || porEnviar({ envios }, enCurso.hoy.fecha).length > 0) return enCurso;
  return quedoAbandonado(enCurso.entrenamiento, ahora) ? null : enCurso;
}

// Al tocar "Empezar entrenamiento". Si hoy ya hiciste alguna serie, sigues con ese.
export function abrir(enCurso: EnCurso | null, cola: Cola, hoy: Hoy, ahora: string): EnCurso | null {
  const toca = hoy.plan ?? hoy.falta;
  if (!toca) return enCurso;

  if (enCurso && esElMismoDia(enCurso.hoy, hoy)) {
    const { entrenamiento } = enCurso;
    if (contarSeries(entrenamiento).hechas > 0) return enCurso;
    // Lo abriste, le cambiaste algo y te saliste antes de la primera serie. Si no le cambiaste nada empieza de
    // nuevo, por si en ese rato editaste la rutina.
    const { despues, ejercicios } = entrenamiento;
    const loCambiaste =
      despues.length > 0 || ejercicios.some(({ sustituyeA, notaDeHoy }) => sustituyeA !== null || notaDeHoy !== null);
    if (loCambiaste || hoy.leidoEn < cola.guardadoEn) {
      return { hoy, entrenamiento: { ...entrenamiento, iniciadoEn: ahora } };
    }
  }

  const recupera = hoy.plan ? null : (hoy.falta?.fecha ?? null);
  const nuevo = empezar(toca.nombre, toca.ejercicios, recupera, ahora);
  return { hoy, entrenamiento: porEnviar(cola, hoy.fecha).reduce(aplicar, nuevo) };
}

// Qué queda abierto cuando llegan datos de la base. Manda la base, y encima van los cambios que todavía no
// le han llegado: así ves lo que hiciste en otro dispositivo sin perder lo de este. Sin señal se hace lo mismo con el
// cuaderno, que se leyó hace rato: por eso la hora puede venir aparte.
export function sincronizar(enCurso: EnCurso | null, cola: Cola, hoy: Hoy, ahora = hoy.leidoEn): EnCurso | null {
  const abierto = enCurso && esElMismoDia(enCurso.hoy, hoy) ? enCurso.entrenamiento : null;

  if (!abierto && !hoy.entrenamiento) {
    // Es de otro día. Si pasaste de medianoche entrenando, sigues; si te fuiste sin terminar, ya no.
    return enCurso && !quedoAbandonado(enCurso.entrenamiento, ahora) ? enCurso : null;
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
  // Los que dejaste para después solo se saben aquí. Quita los que ya no estén o ya hayas terminado.
  const despues = abierto.despues.filter((dejado) => {
    return dejado !== id && junto.ejercicios.some((ejercicio) => ejercicio.id === dejado && !estaCompleto(ejercicio));
  });
  // Y sigues descansando, salvo que en otro dispositivo hayas hecho lo que faltaba.
  const descanso = siguientePendiente(junto) < 0 ? null : abierto.descanso;
  return { ...junto, actual, corrigiendo: posicion < 0 ? null : posicion, despues, descanso };
}

function sinSeries(entrenamiento: Entrenamiento): Entrenamiento {
  const ejercicios = entrenamiento.ejercicios.map((ejercicio) => ({ ...ejercicio, hechas: [] }));
  return { ...entrenamiento, ejercicios, terminadoEn: null };
}

const PAUSA_MAXIMA = 4 * 60 * 60 * 1000;

function quedoAbandonado({ iniciadoEn, ejercicios }: Entrenamiento, ahora: number) {
  const horas = [iniciadoEn, ...ejercicios.flatMap(({ hechas }) => hechas.map((serie) => serie.confirmadaEn))];
  const ultima = Math.max(...horas.map((hora) => (hora === null ? 0 : Date.parse(hora))));
  return ahora - ultima > PAUSA_MAXIMA;
}

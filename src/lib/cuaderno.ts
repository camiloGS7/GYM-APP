import { aplicarAgua, type AjustesAgua, type Toma } from "./agua";
import {
  contarRacha,
  faltaPorRecuperar,
  mejorRacha,
  planDe,
  registroDe,
  semanaDe,
  type DiaRutina,
  type Rutina,
} from "./asistencia";
import { aguaPorEnviar, diasPorEnviar, type Cola } from "./cola";
import { sumar, type Cifras, type EjercicioConocido, type Entrenamiento, type Serie } from "./entrenamiento";
import { sumarDias, type Fecha } from "./fechas";
import type { DiaPlaneado, Hoy } from "./hoy";
import { mejorMarca, type Marcas } from "./marcas";
import type { EjercicioDelDia } from "./rutina";

// El cuaderno: todo lo que hace falta para saber qué toca un día sin preguntarle nada a la base. Llega de ella
// cada vez que abres Hoy y queda copiado en el teléfono. Si no hay señal, la app sigue desde ahí.
export type Cuaderno = {
  usuario: { id: string; nombre: string }; // de quién es
  hoy: Fecha; // el día en que está abierto
  leidoEn: number; // a qué hora del servidor se leyó, para saber cuál es más reciente
  esEjemplo: boolean;
  rutinas: Rutina<DiaRutina & { id: string }>[]; // de la más antigua a la más nueva
  planes: Record<string, EjercicioDelDia[]>; // qué se hace en cada día de la rutina, por su id
  entrenamientos: DiaAnotado[];
  catalogo: EjercicioAnotado[];
  entrenamiento: Entrenamiento | null; // el de hoy. Null si no has confirmado ninguna serie
  agua: { tomas: Toma[]; ajustes: AjustesAgua }; // las tomas de hoy
};

// La copia que dejó la versión anterior de la app no trae lo que aquí es opcional.
export type DiaAnotado = { fecha: Fecha; cubreFecha: Fecha; nombre?: string; cifras?: Cifras };

export type EjercicioAnotado = Omit<EjercicioConocido, "anteriores"> & {
  archivado: boolean;
  veces: Vez[]; // las últimas que lo hiciste, primero la más reciente
  mejor?: number | null; // tu mejor marca hasta antes de ayer: lo de ayer y lo de hoy está en "veces". Null: no hay
};

type Vez = { fecha: Fecha; series: Serie[] };

// Cuántas veces se guardan. Con dos alcanza: si hoy ya lo hiciste, la de antes es la que sirve de guía.
export const VECES = 2;

// La pantalla Hoy, como estaría si no hubieras entrenado y con lo que llevas aparte. "conEntrenamiento" los junta.
export function armarHoy(cuaderno: Cuaderno): Hoy {
  const { usuario, hoy, leidoEn, esEjemplo, rutinas, entrenamientos, catalogo, entrenamiento } = cuaderno;
  const registro = registroDe({ hoy, rutinas, entrenamientos: entrenamientos.filter(({ fecha }) => fecha !== hoy) });
  const pendiente = faltaPorRecuperar(registro);
  const plan = planear(cuaderno, hoy);
  const falta = pendiente && planear(cuaderno, pendiente);

  return {
    usuario,
    fecha: hoy,
    leidoEn,
    esEjemplo,
    racha: contarRacha(registro),
    mejorRacha: mejorRacha(registro),
    semana: semanaDe(registro),
    plan: plan && plan.ejercicios.length > 0 ? plan : null,
    sinEjercicios: plan && plan.ejercicios.length === 0 ? plan.nombre : null,
    falta: pendiente && falta ? { ...falta, fecha: pendiente } : null,
    manana: planear(cuaderno, sumarDias(hoy, 1)),
    entrenamiento,
    alternativas: catalogo.filter(({ archivado }) => !archivado).map((ejercicio) => conocer(ejercicio, hoy)),
  };
}

// Qué toca un día, con cada ejercicio como lo hiciste la última vez. Null si es de descanso.
function planear({ hoy, rutinas, planes, catalogo }: Cuaderno, fecha: Fecha): DiaPlaneado | null {
  const dia = planDe(rutinas, fecha);
  if (!dia || dia.esDescanso) return null;
  const ejercicios = (planes[dia.id] ?? []).flatMap(({ ejercicioId, ...objetivo }) => {
    const ejercicio = catalogo.find(({ id }) => id === ejercicioId);
    return ejercicio ? [{ ...conocer(ejercicio, hoy), ...objetivo }] : [];
  });
  return { nombre: dia.nombre, ejercicios };
}

function conocer({ id, nombre, grupo, usaPeso, saltoKg, nota, veces }: EjercicioAnotado, hoy: Fecha): EjercicioConocido {
  const anteriores = veces.find(({ fecha }) => fecha < hoy)?.series ?? [];
  return { id, nombre, grupo, usaPeso, saltoKg, nota, anteriores };
}

// Tus mejores marcas antes de ese día. Sirven para saber si lo de ese día es un récord, así que no lo incluyen.
export function marcasAntesDe({ catalogo }: Pick<Cuaderno, "catalogo">, fecha: Fecha): Marcas {
  return new Map(
    catalogo.flatMap(({ id, usaPeso, veces, mejor }) => {
      if (mejor === undefined) return []; // no se sabe, así que no se celebra nada
      const series = veces.filter((vez) => vez.fecha < fecha).flatMap((vez) => vez.series);
      const marca = mejorMarca(mejor, series, usaPeso);
      return marca === null ? [] : [[id, marca] as const];
    }),
  );
}

export type DiaConCifras = Required<DiaAnotado>;

// La última vez que hiciste ese mismo día, como "Pierna", antes de esa fecha. Null: es la primera. Undefined: no se
// sabe, porque es la copia de la versión anterior.
export function ultimaVezDe({ entrenamientos }: Pick<Cuaderno, "entrenamientos">, nombre: string, fecha: Fecha) {
  const deAntes = entrenamientos.filter((dia) => dia.fecha < fecha);
  const suyos = deAntes.filter((dia): dia is DiaConCifras => dia.nombre === nombre && dia.cifras !== undefined);
  if (suyos.length > 0) return suyos.toSorted(primeroLaReciente)[0];
  return deAntes.some((dia) => dia.nombre === undefined) ? undefined : null;
}

// Empieza un día nuevo, sin entrenamiento ni agua. Lo de ayer ya está anotado. No pasa hacia atrás: si el reloj
// del teléfono está mal, manda el día que dijo el servidor.
export function pasarPagina(cuaderno: Cuaderno, hoy: Fecha): Cuaderno {
  if (hoy <= cuaderno.hoy) return cuaderno;
  return { ...cuaderno, hoy, entrenamiento: null, agua: { ...cuaderno.agua, tomas: [] } };
}

// Anota lo que llevas de ese día. Así, mañana cuenta para la racha y sirve de guía aunque la base no haya respondido.
export function anotar(cuaderno: Cuaderno, fecha: Fecha, entrenamiento: Entrenamiento): Cuaderno {
  const { nombre, recupera } = entrenamiento;
  const cifras = sumar(entrenamiento.ejercicios.flatMap(({ hechas }) => hechas));
  const hecho = cifras.series > 0; // antes de la primera serie, manda lo que llegó de la base
  const ejercicios = hecho ? entrenamiento.ejercicios : [];
  const dia = { fecha, cubreFecha: recupera ?? fecha, nombre, cifras };
  return {
    ...cuaderno,
    entrenamientos: reemplazar(cuaderno.entrenamientos, [fecha], hecho ? [dia] : []),
    catalogo: cuaderno.catalogo.map((ejercicio) => {
      const enCurso = ejercicios.find(({ id }) => id === ejercicio.id);
      const series = (enCurso?.hechas ?? []).map(({ pesoKg, repeticiones, rir }) => ({ pesoKg, repeticiones, rir }));
      const veces = reemplazar(ejercicio.veces, [fecha], series.length > 0 ? [{ fecha, series }] : []);
      const salen = veces.slice(VECES).flatMap((vez) => vez.series);
      const { mejor } = ejercicio;
      return {
        ...ejercicio,
        nota: enCurso ? enCurso.nota : ejercicio.nota,
        veces: veces.slice(0, VECES),
        mejor: mejor === undefined ? undefined : mejorMarca(mejor, salen, ejercicio.usaPeso),
      };
    }),
    entrenamiento: fecha !== cuaderno.hoy ? cuaderno.entrenamiento : hecho ? entrenamiento : null,
  };
}

// El más reciente de los dos: el que había aquí o el que llega. Al que llega le suma lo que hiciste aquí y la base
// todavía no tiene: el agua de hoy y los entrenamientos de otros días que siguen en la cola. El de hoy lo junta
// "sincronizar".
export function recibir(recordado: Cuaderno | null, llegado: Cuaderno, cola: Cola): Cuaderno {
  const anterior = recordado?.usuario.id === llegado.usuario.id ? recordado : null;
  // Al volver a una pantalla que seguía montada, llega otra vez lo que ya mostraba.
  if (anterior && llegado.leidoEn <= anterior.leidoEn) return anterior;

  // Se leyó antes de guardar lo último: aquí hay más que allá.
  const vaAtras = anterior?.hoy === llegado.hoy && llegado.leidoEn < cola.guardadoEn;
  const tomas = vaAtras
    ? anterior.agua.tomas
    : aguaPorEnviar(cola, llegado.hoy).reduce(aplicarAgua, llegado.agua.tomas);
  const conAgua = { ...llegado, agua: { ...llegado.agua, tomas } };

  const otrosDias = diasPorEnviar(cola).filter((fecha) => fecha !== llegado.hoy);
  if (!anterior || otrosDias.length === 0) return conAgua;
  return {
    ...conAgua,
    entrenamientos: reemplazar(llegado.entrenamientos, otrosDias, anterior.entrenamientos),
    catalogo: llegado.catalogo.map((ejercicio) => {
      const veces = anterior.catalogo.find(({ id }) => id === ejercicio.id)?.veces ?? [];
      return { ...ejercicio, veces: reemplazar(ejercicio.veces, otrosDias, veces).slice(0, VECES) };
    }),
  };
}

// Deja en esas fechas lo que digan las nuevas, y las demás como estaban. Primero la más reciente.
function reemplazar<Fila extends { fecha: Fecha }>(filas: Fila[], fechas: Fecha[], nuevas: Fila[]): Fila[] {
  return [
    ...filas.filter(({ fecha }) => !fechas.includes(fecha)),
    ...nuevas.filter(({ fecha }) => fechas.includes(fecha)),
  ].toSorted(primeroLaReciente);
}

function primeroLaReciente(a: { fecha: Fecha }, b: { fecha: Fecha }) {
  return a.fecha < b.fecha ? 1 : -1;
}

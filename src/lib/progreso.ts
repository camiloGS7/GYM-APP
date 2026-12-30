import { contarRacha, planDe, registroDe, seEntrena } from "./asistencia";
import type { Cola } from "./cola";
import type { DiaConCifras } from "./cuaderno";
import { LISTA_GRUPOS, type Grupo } from "./ejercicios";
import { sumar, type Cifras, type EjercicioConocido } from "./entrenamiento";
import { lunesDe, sumarDias, type Fecha } from "./fechas";
import {
  escribirCambio,
  escribirCuando,
  escribirFecha,
  escribirMarca,
  escribirNumero,
  plural,
  redondear,
} from "./formato";
import { conElDia, estaAdelante, type Historial } from "./historial";
import { cuandoSubir, describirSubida, medir, mejorSerie, type Marca } from "./marcas";
import type { Medicion } from "./medidas";
import type { Objetivo } from "./rutina";
import type { EnCurso } from "./sincronizar";

// Lo que muestra Progreso y la comparación del resumen. Nada de esto se guarda: sale de las series que anotaste.

export type Progreso = Omit<Historial, "motivos"> & {
  ejercicios: EjercicioConSesiones[]; // solo los que has hecho alguna vez
  mediciones: Medicion[]; // en orden
};

export type EjercicioConSesiones = Pick<EjercicioConocido, "id" | "nombre" | "grupo" | "usaPeso" | "saltoKg"> & {
  sesiones: Sesion[]; // en el orden en que las hiciste
};

export type Sesion = {
  fecha: Fecha;
  orden: number; // en qué lugar del entrenamiento lo hiciste
  objetivo: Objetivo; // lo que tocaba ese día
  series: Marca[];
};

// Pone por delante lo que llevas en este navegador y la base todavía no tiene.
export function conLoDeAqui(progreso: Progreso, enCurso: EnCurso | null, cola: Cola): Progreso {
  return estaAdelante(enCurso, cola, progreso) ? conSusSeries(progreso, enCurso) : progreso;
}

// Pone las series de un entrenamiento en lugar de las que hubiera ese día.
export function conSusSeries(progreso: Progreso, enCurso: EnCurso): Progreso {
  const { fecha } = enCurso.hoy;
  const hechos = enCurso.entrenamiento.ejercicios.flatMap((ejercicio, i): EjercicioConSesiones[] => {
    const { id, nombre, grupo, usaPeso, saltoKg, series, repsMin, repsMax, hechas } = ejercicio;
    if (hechas.length === 0) return [];
    const sesion = { fecha, orden: i + 1, objetivo: { series, repsMin, repsMax }, series: hechas };
    return [{ id, nombre, grupo, usaPeso, saltoKg, sesiones: [sesion] }];
  });
  const deAntes = progreso.ejercicios.map((ejercicio) => {
    const suyo = hechos.find(({ id }) => id === ejercicio.id);
    const sesiones = ejercicio.sesiones.filter((sesion) => sesion.fecha !== fecha);
    return { ...ejercicio, sesiones: [...sesiones, ...(suyo?.sesiones ?? [])] };
  });
  const nuevos = hechos.filter(({ id }) => !progreso.ejercicios.some((ejercicio) => ejercicio.id === id));
  const ejercicios = [...deAntes, ...nuevos].filter(({ sesiones }) => sesiones.length > 0);
  return { ...conElDia(progreso, enCurso), ejercicios };
}

// ---------- Un ejercicio ----------

// El primero que hiciste en tu último entrenamiento
export function ejercicioInicial(ejercicios: EjercicioConSesiones[]) {
  const ultima = ({ sesiones }: EjercicioConSesiones) => sesiones.at(-1)!;
  return ejercicios.toSorted((a, b) => {
    const [una, otra] = [ultima(a), ultima(b)];
    return una.fecha === otra.fecha ? una.orden - otra.orden : una.fecha < otra.fecha ? 1 : -1;
  })[0];
}

// Se mide en kilos si usa peso y alguna vez lo anotaste. Si no, en repeticiones.
export function vaEnKilos({ usaPeso, sesiones }: Pick<EjercicioConSesiones, "usaPeso" | "sesiones">) {
  return usaPeso && sesiones.some(({ series }) => series.some(({ pesoKg }) => pesoKg !== null));
}

// Una sesión en la gráfica: tu mejor serie de ese día y todo lo que levantaste
export type Punto = { fecha: Fecha; series: Marca[]; mejor: Marca; valor: number; total: number };

export function puntosDe(ejercicio: EjercicioConSesiones): Punto[] {
  const enKilos = vaEnKilos(ejercicio);
  return ejercicio.sesiones.flatMap(({ fecha, series }) => {
    const mejor = mejorSerie(series, enKilos);
    if (!mejor) return []; // esa vez no anotaste el peso
    const { kg, repeticiones } = sumar(series);
    return [{ fecha, series, mejor, valor: medir(mejor, enKilos)!, total: enKilos ? kg : repeticiones }];
  });
}

// De dónde sale el total de ese día: "35 × 13 + 35 × 7 + 35 × 7". Null si sería repetir el mismo número.
export function escribirSuma({ series }: Pick<Punto, "series">, enKilos: boolean) {
  if (!enKilos && series.length === 1) return null;
  const partes = enKilos
    ? series.filter(({ pesoKg }) => pesoKg !== null).map(escribirMarca)
    : series.map(({ repeticiones }) => `${repeticiones}`);
  // Si no cabe en un renglón, se parte entre dos series y no por la mitad de una.
  return partes.map((parte) => parte.replaceAll(" ", "\u00a0")).join("\u00a0+ ");
}

// Tu mejor serie y tu mejor día. Si los igualaste, la primera vez.
export function mejoresDe(puntos: Punto[]) {
  const primero = (comparar: (a: Punto, b: Punto) => number) => puntos.toSorted(comparar).at(0);
  return {
    serie: primero((a, b) => b.valor - a.valor || b.mejor.repeticiones - a.mejor.repeticiones),
    dia: primero((a, b) => b.total - a.total),
  };
}

// "+20 kg desde el 3 de noviembre". Con el mismo peso, lo que cuenta son las repeticiones.
export function describirAvance(puntos: Punto[], enKilos: boolean, hoy: Fecha) {
  const [primero, ultimo] = [puntos[0], puntos.at(-1)!];
  const cuando = escribirCuando(primero.fecha, hoy);
  const cambio = redondear(ultimo.valor - primero.valor);
  if (cambio !== 0 && enKilos) return `${escribirCambio(cambio)} kg desde ${cuando}`;
  const deReps = ultimo.mejor.repeticiones - primero.mejor.repeticiones;
  if (deReps === 0) return `Igual que ${cuando}`;
  const reps = `${escribirCambio(deReps)} ${Math.abs(deReps) === 1 ? "repetición" : "repeticiones"} desde ${cuando}`;
  return enKilos ? `${reps}, con el mismo peso` : reps;
}

// Con lo de la última sesión, si ya toca subir de peso
export function subidaDe({ usaPeso, saltoKg, sesiones }: EjercicioConSesiones) {
  const { objetivo, series } = sesiones.at(-1)!;
  const subida = cuandoSubir({ usaPeso, saltoKg, ...objetivo, anteriores: series });
  return subida && { ...subida, ...describirSubida(subida, objetivo) };
}

// ---------- La semana ----------

export type Semana = {
  lunes: Fecha;
  domingo: Fecha;
  esPrimera: boolean;
  enCurso: boolean;
  cumplidos: number;
  programados: number;
  racha: number; // la de hoy o, si la semana ya terminó, la que llevabas al cerrarla
  total: Cifras;
  antes: Cifras | null; // lo de la semana anterior. Null: no hay con qué comparar
  haySinPeso: boolean; // alguna serie no suma kilos
  grupos: { grupo: Grupo; total: Cifras; antes: Cifras | null }[];
};

// La primera en la que entrenaste
export function primeraSemana({ hoy, entrenamientos }: Pick<Progreso, "hoy" | "entrenamientos">) {
  return lunesDe(entrenamientos.at(0)?.fecha ?? hoy);
}

export function verSemana(progreso: Progreso, lunes: Fecha): Semana {
  const { hoy, rutinas, entrenamientos, ejercicios } = progreso;
  const domingo = sumarDias(lunes, 6);
  const enCurso = hoy <= domingo;

  // Como estaba al cerrar esa semana: lo que hiciste después no cuenta.
  const registro = registroDe({
    hoy: enCurso ? hoy : sumarDias(domingo, 1),
    rutinas,
    entrenamientos: entrenamientos.filter(({ fecha }) => fecha <= domingo),
  });
  const programados = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).filter((fecha) => {
    const plan = planDe(rutinas, fecha);
    return plan !== undefined && seEntrena(plan);
  });

  const suyos = entrenamientos.filter(({ cubreFecha }) => lunesDe(cubreFecha) === lunes);
  // La semana en curso se compara con los mismos días de la anterior. Contra la semana entera, hasta el domingo
  // siempre parecería que vas perdiendo.
  const anteriores = entrenamientos.filter(({ cubreFecha }) => {
    const unaDespues = sumarDias(cubreFecha, 7);
    return enCurso ? suyos.some((dia) => dia.cubreFecha === unaDespues) : lunesDe(unaDespues) === lunes;
  });
  const ahora = sumarPorGrupo(ejercicios, suyos);
  const antes = sumarPorGrupo(ejercicios, anteriores);

  return {
    lunes,
    domingo,
    esPrimera: lunes === primeraSemana(progreso),
    enCurso,
    cumplidos: programados.filter((fecha) => registro.cubiertos.has(fecha)).length,
    programados: programados.length,
    racha: contarRacha(registro),
    total: juntar([...ahora.values()]),
    antes: antes.size > 0 ? juntar([...antes.values()]) : null,
    haySinPeso: seriesDe(ejercicios, suyos).some(({ pesoKg }) => pesoKg === null),
    grupos: [...ahora].map(([grupo, total]) => ({ grupo, total, antes: antes.get(grupo) ?? null })),
  };
}

function seriesDe(ejercicios: EjercicioConSesiones[], dias: { fecha: Fecha }[]) {
  const fechas = new Set(dias.map(({ fecha }) => fecha));
  return ejercicios.flatMap(({ sesiones }) => {
    return sesiones.filter(({ fecha }) => fechas.has(fecha)).flatMap(({ series }) => series);
  });
}

// Solo los músculos que trabajaste, en el orden de siempre
function sumarPorGrupo(ejercicios: EjercicioConSesiones[], dias: { fecha: Fecha }[]) {
  const porGrupo = new Map<Grupo, Cifras>();
  for (const grupo of LISTA_GRUPOS) {
    const series = seriesDe(ejercicios.filter((ejercicio) => ejercicio.grupo === grupo), dias);
    if (series.length > 0) porGrupo.set(grupo, sumar(series));
  }
  return porGrupo;
}

function juntar(cifras: Cifras[]): Cifras {
  return cifras.reduce(
    (suma, una) => ({
      kg: suma.kg + una.kg,
      repeticiones: suma.repeticiones + una.repeticiones,
      series: suma.series + una.series,
    }),
    sumar([]),
  );
}

export type Unidad = "kg" | "series";

// Los kilos cambian en miles, así que se entienden mejor en porcentaje. Las series son pocas: se cuentan.
export function cambioEntre(ahora: Cifras, antes: Cifras | null, unidad: Unidad): number | null {
  if (!antes || antes[unidad] === 0) return null;
  const diferencia = ahora[unidad] - antes[unidad];
  return unidad === "kg" ? Math.round((diferencia / antes.kg) * 100) : diferencia;
}

// "3 % más que la semana anterior", o por qué no se puede comparar
export function compararSemana(semana: Semana, unidad: Unidad) {
  const { esPrimera, enCurso, total, antes } = semana;
  if (total.series === 0) return enCurso ? "Aún no has entrenado esta semana." : "No entrenaste esta semana.";
  const cambio = cambioEntre(total, antes, unidad);
  if (cambio === null) {
    if (esPrimera) return "Es tu primera semana. En la próxima verás aquí cuánto cambia.";
    if (antes) return "La semana anterior solo hiciste ejercicios sin peso: compáralas en Series.";
    return `La semana anterior no entrenaste${enCurso ? " esos días" : ""}: no hay con qué comparar.`;
  }
  const cuanto = unidad === "kg" ? `${Math.abs(cambio)} %` : plural(Math.abs(cambio), "serie");
  const conQue = enCurso ? "en los mismos días de la semana anterior" : "la semana anterior";
  if (cambio === 0) return `Igual que ${conQue}`;
  return `${cuanto} ${cambio > 0 ? "más" : "menos"} que ${conQue}`;
}

// ---------- El resumen de un entrenamiento ----------

// Los kilos que levantaste hoy frente a los de la última vez que hiciste ese día. Si levantaste menos y se sabe
// por qué, lo dice: no siempre es ir para atrás.
export function compararDia(ahora: Cifras, { nombre, fecha, cifras: antes }: DiaConCifras, hoy: Fecha) {
  const enKilos = ahora.kg > 0 && antes.kg > 0;
  const unidad = enKilos ? "kg" : "repeticiones";
  const escribir = (valor: number) => {
    return enKilos ? `${escribirNumero(valor)} kg` : plural(valor, "repetición", "repeticiones");
  };
  const diferencia = redondear(ahora[unidad] - antes[unidad]);
  const cuanto = escribir(Math.abs(diferencia));

  const deMenos = antes.series - ahora.series;
  const masPesado = enKilos && ahora.kg / ahora.repeticiones > antes.kg / antes.repeticiones;
  let porque = "";
  if (diferencia < 0 && deMenos > 0) porque = ` Hoy hiciste ${plural(deMenos, "serie")} menos.`;
  else if (diferencia < 0 && masPesado) porque = " Hoy usaste más peso y bajaron las repeticiones: es normal.";

  const cambio = diferencia === 0 ? "Igual" : `${cuanto} ${diferencia > 0 ? "más" : "menos"}`;
  return {
    titulo: `${cambio} que la última vez`,
    detalle: `El ${escribirFecha(fecha, hoy)} hiciste ${nombre} con ${escribir(antes[unidad])}.${porque}`,
  };
}

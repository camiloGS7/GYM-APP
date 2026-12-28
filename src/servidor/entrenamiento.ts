import "server-only";
import { randomUUID } from "node:crypto";
import { enTurno, esRepetido, type Tablas } from "./turno";
import type { CambioDelDia } from "./validar";

// Guarda un cambio del entrenamiento de ese día. Si llega dos veces, la segunda no cambia nada: el
// teléfono lo repite cuando no sabe si llegó. Responde falso si no se puede guardar.
export async function guardarCambio(usuarioId: string, envio: CambioDelDia, puedeCrearlo = true): Promise<boolean> {
  try {
    return await enTurno(usuarioId, (t) => hacerCambio(t, usuarioId, envio, puedeCrearlo));
  } catch (error) {
    // Otro entrenamiento ya cumple ese día, o el id de la serie es de otra
    if (esRepetido(error)) return false;
    throw error;
  }
}

async function hacerCambio(t: Tablas, usuarioId: string, envio: CambioDelDia, puedeCrearlo: boolean) {
  const { cambio } = envio;
  const guardado = await leerGuardado(t, usuarioId, envio.fecha);
  switch (cambio.tipo) {
    case "serie":
      if (!guardado && !puedeCrearlo) return false; // lo borraste en otro dispositivo
      return guardarSerie(t, usuarioId, envio, cambio, guardado);
    case "quitar":
      return quitarSerie(t, cambio.serieId, guardado);
    case "plan":
      return guardarPlan(t, usuarioId, envio.ejercicios, guardado);
    case "nota":
      return guardarNotas(t, usuarioId, cambio, guardado);
    case "terminar":
      return terminar(t, cambio.terminadoEn, guardado);
  }
}

type Guardado = Awaited<ReturnType<typeof leerGuardado>>;

function leerGuardado(t: Tablas, usuarioId: string, fecha: string) {
  return t.Entrenamiento.where({ usuarioId, fecha })
    .select("id", "iniciadoEn")
    .include("ejercicios", (ejercicios) =>
      ejercicios.select("id", "ejercicioId", "orden").include("series", (series) => series.select("id", "numero")),
    )
    .first();
}

type Cambio<Tipo> = Extract<CambioDelDia["cambio"], { tipo: Tipo }>;
type Planeado = CambioDelDia["ejercicios"][number];

async function guardarSerie(
  t: Tablas,
  usuarioId: string,
  envio: CambioDelDia,
  cambio: Cambio<"serie">,
  guardado: Guardado,
) {
  const { id, confirmadaEn, repeticiones, rir, pesoKg } = cambio.serie;
  const datos = { repeticiones, rir, pesoKg: pesoKg === null ? null : String(pesoKg) };
  const ejercicio = guardado?.ejercicios.find(({ ejercicioId }) => ejercicioId === cambio.ejercicioId);

  if (ejercicio?.series.some((serie) => serie.id === id)) {
    await t.Serie.where({ id }).updateAndCount(datos);
    return true;
  }

  const ejercicioEntrenamientoId =
    ejercicio?.id ?? (await copiarPlan(t, usuarioId, envio, cambio.ejercicioId, guardado));
  if (!ejercicioEntrenamientoId) return false;
  // El número solo da el orden. Si quitas una del medio, las demás conservan el suyo.
  const numero = Math.max(0, ...(ejercicio?.series ?? []).map(({ numero }) => numero)) + 1;
  await t.Serie.create({ ...datos, id, ejercicioEntrenamientoId, numero, confirmadaEn: new Date(confirmadaEn) });
  return true;
}

// Con la primera serie crea el entrenamiento y copia el plan entero, para que un cambio de rutina no lo
// altere. Después solo añade el ejercicio que falte. Devuelve la fila del ejercicio, o null si alguno no
// es de esta cuenta.
async function copiarPlan(t: Tablas, usuarioId: string, envio: CambioDelDia, ejercicioId: string, guardado: Guardado) {
  const { fecha, cubreFecha, nombre, iniciadoEn, ejercicios } = envio;
  const faltan = guardado ? ejercicios.filter((planeado) => planeado.ejercicioId === ejercicioId) : ejercicios;
  if (!(await sonSuyos(t, usuarioId, faltan))) return null;

  const entrenamientoId = guardado?.id ?? randomUUID();
  if (!guardado) {
    await t.Entrenamiento.create({
      id: entrenamientoId,
      usuarioId,
      fecha,
      cubreFecha,
      nombre,
      iniciadoEn: iniciadoEn === null ? null : new Date(iniciadoEn),
    });
  }

  const ultimo = Math.max(0, ...(guardado?.ejercicios ?? []).map(({ orden }) => orden));
  const filas = faltan.map((planeado, i) => {
    return { ...comoFila(planeado, ultimo + i + 1), id: randomUUID(), entrenamientoId };
  });
  await t.EjercicioEntrenamiento.createAndCount(filas);
  return filas.find((fila) => fila.ejercicioId === ejercicioId)?.id ?? null;
}

function comoFila({ series, ...planeado }: Planeado, orden: number) {
  return { ...planeado, seriesObjetivo: series, orden };
}

// Si todos están en el catálogo de esta cuenta, también los que se sustituyen
async function sonSuyos(t: Tablas, usuarioId: string, ejercicios: Planeado[]) {
  const ids = new Set(ejercicios.flatMap(({ ejercicioId, sustituyeAId: otro }) => [ejercicioId, otro ?? ejercicioId]));
  const suyos = await t.Ejercicio.where({ usuarioId })
    .where((ejercicio) => ejercicio.id.in([...ids]))
    .select("id")
    .all();
  return suyos.length === ids.size;
}

async function quitarSerie(t: Tablas, serieId: string, guardado: Guardado) {
  const series = guardado?.ejercicios.flatMap(({ series }) => series) ?? [];
  if (!guardado || !series.some(({ id }) => id === serieId)) return true; // ya la habías quitado
  // Al quitar la única que había, el día queda otra vez sin hacer.
  if (series.length === 1) await t.Entrenamiento.where({ id: guardado.id }).deleteAll();
  else await t.Serie.where({ id: serieId }).deleteAll();
  return true;
}

// Deja los ejercicios del día como los ves: con los que cambiaste y en el orden en que los haces.
async function guardarPlan(t: Tablas, usuarioId: string, ejercicios: Planeado[], guardado: Guardado) {
  if (!guardado) return true; // todavía no hay series: el plan llega con la primera
  if (!(await sonSuyos(t, usuarioId, ejercicios))) return false;

  // Los que ya no están se quitan. Si en otro dispositivo les hiciste series, se quedan al final.
  const sobran = guardado.ejercicios.filter(({ ejercicioId }) => {
    return !ejercicios.some((planeado) => planeado.ejercicioId === ejercicioId);
  });
  const sinSeries = sobran.filter(({ series }) => series.length === 0).map(({ id }) => id);
  if (sinSeries.length > 0) await t.EjercicioEntrenamiento.where((fila) => fila.id.in(sinSeries)).deleteAll();
  for (const [i, { id }] of sobran.filter(({ series }) => series.length > 0).entries()) {
    await t.EjercicioEntrenamiento.where({ id }).updateAndCount({ orden: ejercicios.length + i + 1 });
  }

  for (const [i, planeado] of ejercicios.entries()) {
    const fila = comoFila(planeado, i + 1);
    const { id } = guardado.ejercicios.find(({ ejercicioId }) => ejercicioId === planeado.ejercicioId) ?? {};
    if (id) await t.EjercicioEntrenamiento.where({ id }).updateAndCount(fila);
    else await t.EjercicioEntrenamiento.create({ ...fila, id: randomUUID(), entrenamientoId: guardado.id });
  }
  return true;
}

async function guardarNotas(t: Tablas, usuarioId: string, cambio: Cambio<"nota">, guardado: Guardado) {
  const { ejercicioId, siempre, hoy } = cambio;
  if (siempre !== undefined) {
    // Igual que al editarlo en Ajustes: si era de ejemplo, pasa a ser tuyo.
    const fila = { nota: siempre, esEjemplo: false };
    if ((await t.Ejercicio.where({ id: ejercicioId, usuarioId }).updateAndCount(fila)) === 0) return false;
  }
  if (hoy !== undefined && guardado) {
    await t.EjercicioEntrenamiento.where({ ejercicioId, entrenamientoId: guardado.id }).updateAndCount({ nota: hoy });
  }
  return true;
}

async function terminar(t: Tablas, terminadoEn: string | null, guardado: Guardado) {
  if (!guardado) return true; // sin series no hay nada que terminar
  const { id, iniciadoEn } = guardado;
  const fin = terminadoEn === null ? null : new Date(terminadoEn);
  // Los relojes de dos dispositivos no siempre coinciden, y la base no deja terminar antes de empezar.
  const ajustado = fin && iniciadoEn && fin < iniciadoEn ? iniciadoEn : fin;
  await t.Entrenamiento.where({ id }).updateAndCount({ terminadoEn: ajustado });
  return true;
}

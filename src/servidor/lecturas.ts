import "server-only";
import { VECES, type EjercicioAnotado } from "@/lib/cuaderno";
import { reabrir, type Cifras, type EjercicioConocido, type Entrenamiento } from "@/lib/entrenamiento";
import { diaEnBogota, type Fecha } from "@/lib/fechas";
import type { DiaPlaneado } from "@/lib/hoy";
import type { Medicion } from "@/lib/medidas";
import type { EjercicioConSesiones } from "@/lib/progreso";
import type { EjercicioDelDia } from "@/lib/rutina";
import { db } from "@/prisma/db";
import type { Tablas } from "./turno";

// Lo que las pantallas leen de la base. No revisan de quién es la sesión: eso lo hace quien las llama.

// Todas sus versiones, de la más antigua a la más nueva
export function leerRutinas(t: Tablas, usuarioId: string) {
  return t.Rutina.where({ usuarioId })
    .select("vigenteDesde", "esEjemplo")
    .include("dias", (dias) =>
      dias.select("id", "diaSemana", "nombre", "esDescanso").include("ejercicios", (ejercicios) => ejercicios.count()),
    )
    .orderBy((rutina) => rutina.vigenteDesde.asc())
    .all();
}

// En el orden en que los hiciste. Un entrenamiento cuenta cuando tiene al menos una serie.
export function leerEntrenamientos(t: Tablas, usuarioId: string) {
  return t.Entrenamiento.where({ usuarioId })
    .select("fecha", "cubreFecha", "nombre", "esEjemplo")
    .where((entrenamiento) => entrenamiento.ejercicios.some((ejercicio) => ejercicio.series.some()))
    .orderBy((entrenamiento) => entrenamiento.fecha.asc())
    .all();
}

// Lo que necesitan el Historial y Progreso para saber qué días cumpliste
export async function leerRegistro(usuarioId: string) {
  const ahora = new Date();
  const rutinas = await leerRutinas(db.orm.public, usuarioId);
  const entrenamientos = await leerEntrenamientos(db.orm.public, usuarioId);
  return {
    usuarioId,
    hoy: diaEnBogota(ahora),
    leidoEn: ahora.getTime(),
    esEjemplo: [...rutinas, ...entrenamientos].some(({ esEjemplo }) => esEjemplo),
    rutinas,
    entrenamientos,
  };
}

// Cuánto levantaste cada día, y tu mejor marca de cada ejercicio antes de esa fecha: el peso más alto o, si no usa
// peso, las repeticiones. Las suma la base, en un solo viaje, para no traer todas tus series cada vez que abres Hoy.
export async function leerCifras(usuarioId: string, fecha: Fecha) {
  const plan = db.raw.sql`
    SELECT
      dia.fecha,
      hecho."ejercicioId",
      SUM(COALESCE(serie."pesoKg", 0) * serie.repeticiones) AS kg,
      SUM(serie.repeticiones)::int AS repeticiones,
      COUNT(*)::int AS series,
      MAX(CASE WHEN ejercicio."usaPeso" THEN serie."pesoKg" ELSE serie.repeticiones END)
        FILTER (WHERE dia.fecha < ${fecha}) AS mejor
    FROM entrenamiento AS dia
    JOIN ejercicio_entrenamiento AS hecho ON hecho."entrenamientoId" = dia.id
    JOIN ejercicio ON ejercicio.id = hecho."ejercicioId"
    JOIN serie ON serie."ejercicioEntrenamientoId" = hecho.id
    WHERE dia."usuarioId" = ${usuarioId}
    GROUP BY GROUPING SETS ((dia.fecha), (hecho."ejercicioId"))
  `;
  const filas = await db.query(
    plan
      .returnsRow({
        fecha: { codecId: "pg/date-string@1", nullable: true }, // vacía en las filas que suman por ejercicio
        ejercicioId: { codecId: "pg/uuid@1", nullable: true }, // y este, en las que suman por día
        kg: "pg/numeric@1",
        repeticiones: "pg/int4@1",
        series: "pg/int4@1",
        mejor: { codecId: "pg/numeric@1", nullable: true },
      })
      .build(),
  );

  const dias = new Map<Fecha, Cifras>();
  const mejores = new Map<string, number>();
  for (const { fecha, ejercicioId, kg, mejor, ...cuenta } of filas) {
    if (fecha !== null) dias.set(fecha, { ...cuenta, kg: Number(kg) });
    if (ejercicioId !== null && mejor !== null) mejores.set(ejercicioId, Number(mejor));
  }
  return { dias, mejores };
}

// Un ejercicio con sus series de la última vez que lo hiciste antes de ese día, sin importar en qué día de la
// semana ni con qué rutina
function conUltimaVez(fecha: Fecha) {
  return (ejercicio: Pick<Tablas["Ejercicio"], "select">) =>
    ejercicio.select("id", "nombre", "grupo", "usaPeso", "saltoKg", "nota").include("realizados", (realizados) =>
      realizados
        .select("id")
        .where((realizado) => realizado.series.some())
        .where((realizado) => realizado.entrenamiento.some((dia) => dia.fecha.lt(fecha)))
        .orderBy((realizado) => realizado.entrenamiento.fecha.desc())
        .limit(1)
        .include("series", (series) =>
          series.select("pesoKg", "repeticiones", "rir").orderBy((serie) => serie.numero.asc()),
        ),
    );
}

type FilaEjercicio = NonNullable<Awaited<ReturnType<ReturnType<ReturnType<typeof conUltimaVez>>["first"]>>>;

// La base guarda decimales exactos y los entrega como texto: "102.50"
export const conPeso = <Fila extends { pesoKg: string | null }>({ pesoKg, ...serie }: Fila) => {
  return { ...serie, pesoKg: pesoKg === null ? null : Number(pesoKg) };
};

// El ejercicio nunca es null: la clave foránea no deja borrar uno que está en una rutina o en un entrenamiento.
function conocer(ejercicio: FilaEjercicio | null): EjercicioConocido {
  const { saltoKg, realizados, ...datos } = ejercicio!;
  return { ...datos, saltoKg: Number(saltoKg), anteriores: (realizados[0]?.series ?? []).map(conPeso) };
}

// Todos los de tu catálogo, con las últimas veces que hiciste cada uno
export async function leerEjercicios(usuarioId: string): Promise<Omit<EjercicioAnotado, "mejor">[]> {
  const ejercicios = await db.orm.public.Ejercicio.where({ usuarioId })
    .select("id", "nombre", "grupo", "usaPeso", "saltoKg", "nota", "archivadoEn")
    .include("realizados", (realizados) =>
      realizados
        .select("id")
        .where((realizado) => realizado.series.some())
        .orderBy((realizado) => realizado.entrenamiento.fecha.desc())
        .limit(VECES)
        .include("entrenamiento", (entrenamiento) => entrenamiento.select("fecha"))
        .include("series", (series) =>
          series.select("pesoKg", "repeticiones", "rir").orderBy((serie) => serie.numero.asc()),
        ),
    )
    .all();

  return ejercicios.map(({ saltoKg, archivadoEn, realizados, ...ejercicio }) => ({
    ...ejercicio,
    saltoKg: Number(saltoKg),
    archivado: archivadoEn !== null,
    veces: realizados.map(({ entrenamiento, series }) => ({ fecha: entrenamiento!.fecha, series: series.map(conPeso) })),
  }));
}

// Los que has hecho alguna vez, con todas sus series
export async function leerSesiones(usuarioId: string): Promise<EjercicioConSesiones[]> {
  const ejercicios = await db.orm.public.Ejercicio.where({ usuarioId })
    .select("id", "nombre", "grupo", "usaPeso", "saltoKg")
    .where((ejercicio) => ejercicio.realizados.some((realizado) => realizado.series.some()))
    .include("realizados", (realizados) =>
      realizados
        .select("orden", "seriesObjetivo", "repsMin", "repsMax")
        .where((realizado) => realizado.series.some())
        .orderBy((realizado) => realizado.entrenamiento.fecha.asc())
        .include("entrenamiento", (entrenamiento) => entrenamiento.select("fecha"))
        .include("series", (series) => series.select("pesoKg", "repeticiones").orderBy((serie) => serie.numero.asc())),
    )
    .all();

  return ejercicios.map(({ saltoKg, realizados, ...ejercicio }) => ({
    ...ejercicio,
    saltoKg: Number(saltoKg),
    sesiones: realizados.map(({ entrenamiento, orden, seriesObjetivo, repsMin, repsMax, series }) => ({
      fecha: entrenamiento!.fecha,
      orden,
      objetivo: { series: seriesObjetivo, repsMin, repsMax },
      series: series.map(conPeso),
    })),
  }));
}

// Tu peso y tus medidas, en orden
export async function leerMediciones(usuarioId: string): Promise<Medicion[]> {
  const filas = await db.orm.public.Medicion.where({ usuarioId })
    .select("fecha", "pesoKg", "cinturaCm", "pechoCm", "brazoCm", "musloCm")
    .orderBy((medicion) => medicion.fecha.asc())
    .all();
  const numero = (valor: string | null) => (valor === null ? null : Number(valor));
  return filas.map(({ fecha, pesoKg, cinturaCm, pechoCm, brazoCm, musloCm }) => ({
    fecha,
    pesoKg: numero(pesoKg),
    cinturaCm: numero(cinturaCm),
    pechoCm: numero(pechoCm),
    brazoCm: numero(brazoCm),
    musloCm: numero(musloCm),
  }));
}

// Qué ejercicios lleva cada uno de esos días, por el id del día. No filtra por persona porque los días ya salieron
// de tus rutinas, y de ellos solo cuelga lo tuyo.
export async function leerPlaneados(ids: string[]): Promise<Record<string, EjercicioDelDia[]>> {
  const dias = await db.orm.public.DiaRutina.select("id")
    .where((dia) => dia.id.in(ids))
    .include("ejercicios", (planeados) =>
      planeados
        .select("ejercicioId", "series", "repsMin", "repsMax")
        .orderBy((planeado) => planeado.orden.asc()),
    )
    .all();
  return Object.fromEntries(dias.map(({ id, ejercicios }) => [id, ejercicios]));
}

// Lo que hiciste ese día, con todas sus series
export async function leerEntrenamiento(usuarioId: string, fecha: Fecha): Promise<Entrenamiento | null> {
  const guardado = await db.orm.public.Entrenamiento.where({ usuarioId, fecha })
    .select("nombre", "cubreFecha", "iniciadoEn", "terminadoEn")
    .include("ejercicios", (realizados) =>
      realizados
        .select("seriesObjetivo", "repsMin", "repsMax", "nota")
        .orderBy((realizado) => realizado.orden.asc())
        .include("ejercicio", conUltimaVez(fecha))
        .include("sustituyeA", (planeado) => planeado.select("id", "nombre"))
        .include("series", (series) =>
          series.select("id", "pesoKg", "repeticiones", "rir", "confirmadaEn").orderBy((serie) => serie.numero.asc()),
        ),
    )
    .first();
  if (!guardado) return null;

  const { nombre, cubreFecha, iniciadoEn, terminadoEn } = guardado;
  return reabrir({
    nombre,
    recupera: cubreFecha === fecha ? null : cubreFecha,
    iniciadoEn: iniciadoEn?.toISOString() ?? null,
    terminadoEn: terminadoEn?.toISOString() ?? null,
    ejercicios: guardado.ejercicios.map(({ ejercicio, sustituyeA, series, seriesObjetivo, nota, ...reps }) => ({
      ...conocer(ejercicio),
      ...reps,
      series: seriesObjetivo,
      sustituyeA,
      notaDeHoy: nota,
      hechas: series.map(({ confirmadaEn, ...serie }) => ({
        ...conPeso(serie),
        confirmadaEn: confirmadaEn.toISOString(),
      })),
    })),
  });
}

// Un día que también salió de tu rutina, con cada ejercicio como lo habías hecho antes de esa fecha
export async function leerPlan(id: string, fecha: Fecha): Promise<DiaPlaneado> {
  const { nombre, ejercicios } = (await db.orm.public.DiaRutina.where({ id })
    .select("nombre")
    .include("ejercicios", (planeados) =>
      planeados
        .select("series", "repsMin", "repsMax")
        .orderBy((planeado) => planeado.orden.asc())
        .include("ejercicio", conUltimaVez(fecha)),
    )
    .first())!;
  return { nombre, ejercicios: ejercicios.map(({ ejercicio, ...objetivo }) => ({ ...conocer(ejercicio), ...objetivo })) };
}

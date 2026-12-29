import "server-only";
import { VECES, type EjercicioAnotado } from "@/lib/cuaderno";
import { reabrir, type EjercicioConocido, type Entrenamiento } from "@/lib/entrenamiento";
import type { Fecha } from "@/lib/fechas";
import type { DiaPlaneado } from "@/lib/hoy";
import type { EjercicioDelDia } from "@/lib/rutina";
import { db } from "@/prisma/db";
import type { Tablas } from "./turno";

// Lo que el cuaderno y el Historial leen de la base. No revisan de quién es la sesión: eso lo hace quien las llama.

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
const conPeso = <Fila extends { pesoKg: string | null }>({ pesoKg, ...serie }: Fila) => {
  return { ...serie, pesoKg: pesoKg === null ? null : Number(pesoKg) };
};

// El ejercicio nunca es null: la clave foránea no deja borrar uno que está en una rutina o en un entrenamiento.
function conocer(ejercicio: FilaEjercicio | null): EjercicioConocido {
  const { saltoKg, realizados, ...datos } = ejercicio!;
  return { ...datos, saltoKg: Number(saltoKg), anteriores: (realizados[0]?.series ?? []).map(conPeso) };
}

// Todos los de tu catálogo, con las últimas veces que hiciste cada uno
export async function leerEjercicios(usuarioId: string): Promise<EjercicioAnotado[]> {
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

import "server-only";
import type { Grupo } from "@/lib/ejercicios";
import { reabrir, type EjercicioConocido, type Entrenamiento } from "@/lib/entrenamiento";
import type { Fecha } from "@/lib/fechas";
import type { DiaPlaneado } from "@/lib/hoy";
import { db } from "@/prisma/db";
import type { Tablas } from "./turno";

// Lo que Hoy y el Historial leen de la base. No revisan de quién es la sesión: eso lo hace quien las llama.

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

export async function leerAlternativas(usuarioId: string, grupos: Set<Grupo>, fecha: Fecha) {
  if (grupos.size === 0) return [];
  const ejercicios = await conUltimaVez(fecha)(
    db.orm.public.Ejercicio.where({ usuarioId, archivadoEn: null }).where(({ grupo }) => grupo.in([...grupos])),
  ).all();
  return ejercicios.map(conocer);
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

// Los ejercicios de esos días. No filtra por persona porque los días ya salieron de tus rutinas, y de ellos
// solo cuelga lo tuyo.
export async function leerPlanes(ids: string[], fecha: Fecha): Promise<Map<string, DiaPlaneado>> {
  if (ids.length === 0) return new Map();

  const dias = await db.orm.public.DiaRutina.select("id", "nombre")
    .where((dia) => dia.id.in(ids))
    .include("ejercicios", (planeados) =>
      planeados
        .select("series", "repsMin", "repsMax")
        .orderBy((planeado) => planeado.orden.asc())
        .include("ejercicio", conUltimaVez(fecha)),
    )
    .all();

  return new Map(
    dias.map(({ id, nombre, ejercicios }) => [
      id,
      { nombre, ejercicios: ejercicios.map(({ ejercicio, ...objetivo }) => ({ ...conocer(ejercicio), ...objetivo })) },
    ]),
  );
}

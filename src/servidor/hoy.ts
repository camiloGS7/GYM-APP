import "server-only"; // si una pantalla del navegador lo importa, la app no se construye
import { contarRacha, faltaPorRecuperar, mejorRacha, planDe, semanaDe } from "@/lib/asistencia";
import type { Grupo } from "@/lib/ejercicios";
import { reabrir, type EjercicioConocido, type Entrenamiento } from "@/lib/entrenamiento";
import { diaEnBogota, sumarDias, type Fecha } from "@/lib/fechas";
import type { DiaPlaneado, Hoy } from "@/lib/hoy";
import { db } from "@/prisma/db";
import { exigirSesion } from "./sesion";
import type { Tablas } from "./turno";

// Arma la pantalla Hoy con lo que hay en la base. Devuelve null si todavía no tienes rutina.
export async function leerHoy(): Promise<Hoy | null> {
  // Depende de quien visita, así que lo que sigue nunca se hace al construir la app.
  const usuario = await exigirSesion();
  const ahora = new Date();
  const hoy = diaEnBogota(ahora);

  // Una después de otra, para que las dos usen la conexión que ya abrió la revisión de la sesión.
  // A la vez necesitarían una segunda, y abrirla tarda más que la consulta.
  const rutinas = await leerRutinas(usuario.id);
  const entrenamientos = await leerEntrenamientos(usuario.id);
  const diaHoy = planDe(rutinas, hoy);
  if (!diaHoy) return null;

  // El de hoy va aparte, para que la pantalla lo cuente una sola vez.
  const otrosDias = entrenamientos.filter(({ fecha }) => fecha !== hoy);
  const entrenamiento = otrosDias.length < entrenamientos.length ? await leerEntrenamiento(usuario.id, hoy) : null;
  const cubiertos = new Map(otrosDias.map(({ fecha, cubreFecha }) => [cubreFecha, fecha]));
  const registro = { hoy, rutinas, cubiertos };
  const fechaFalta = faltaPorRecuperar(registro);
  const diaFalta = fechaFalta ? planDe(rutinas, fechaFalta) : undefined;
  const diaManana = planDe(rutinas, sumarDias(hoy, 1));

  const dias = [diaHoy, diaFalta, diaManana].filter((dia) => dia !== undefined);
  const planes = await leerPlanes(dias.filter(({ esDescanso }) => !esDescanso).map(({ id }) => id), hoy);
  const planHoy = planes.get(diaHoy.id);
  const planFalta = diaFalta && planes.get(diaFalta.id);
  const paraEntrenar = [entrenamiento, planHoy, planFalta].flatMap((dia) => dia?.ejercicios ?? []);

  return {
    usuario,
    fecha: hoy,
    leidoEn: ahora.getTime(),
    esEjemplo: [...rutinas, ...entrenamientos].some(({ esEjemplo }) => esEjemplo),
    racha: contarRacha(registro),
    mejorRacha: mejorRacha(registro),
    semana: semanaDe(registro),
    plan: planHoy && planHoy.ejercicios.length > 0 ? planHoy : null,
    sinEjercicios: planHoy && planHoy.ejercicios.length === 0 ? planHoy.nombre : null,
    falta: fechaFalta && planFalta ? { ...planFalta, fecha: fechaFalta } : null,
    manana: (diaManana && planes.get(diaManana.id)) ?? null,
    entrenamiento,
    alternativas: await leerAlternativas(usuario.id, new Set(paraEntrenar.map(({ grupo }) => grupo)), hoy),
  };
}

function leerRutinas(usuarioId: string) {
  return db.orm.public.Rutina.where({ usuarioId })
    .select("vigenteDesde", "esEjemplo")
    .include("dias", (dias) =>
      dias.select("id", "diaSemana", "nombre", "esDescanso").include("ejercicios", (ejercicios) => ejercicios.count()),
    )
    .orderBy((rutina) => rutina.vigenteDesde.asc())
    .all();
}

// Un entrenamiento cuenta cuando tiene al menos una serie.
function leerEntrenamientos(usuarioId: string) {
  return db.orm.public.Entrenamiento.where({ usuarioId })
    .select("fecha", "cubreFecha", "esEjemplo")
    .where((entrenamiento) => entrenamiento.ejercicios.some((ejercicio) => ejercicio.series.some()))
    .all();
}

// Un ejercicio con sus series de la última vez que lo hiciste antes de hoy, sin importar en qué día de la
// semana ni con qué rutina
function conUltimaVez(hoy: Fecha) {
  return (ejercicio: Pick<Tablas["Ejercicio"], "select">) =>
    ejercicio.select("id", "nombre", "grupo", "usaPeso", "saltoKg", "nota").include("realizados", (realizados) =>
      realizados
        .select("id")
        .where((realizado) => realizado.series.some())
        .where((realizado) => realizado.entrenamiento.some((dia) => dia.fecha.lt(hoy)))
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

async function leerAlternativas(usuarioId: string, grupos: Set<Grupo>, hoy: Fecha) {
  if (grupos.size === 0) return [];
  const ejercicios = await conUltimaVez(hoy)(
    db.orm.public.Ejercicio.where({ usuarioId, archivadoEn: null }).where(({ grupo }) => grupo.in([...grupos])),
  ).all();
  return ejercicios.map(conocer);
}

async function leerEntrenamiento(usuarioId: string, hoy: Fecha): Promise<Entrenamiento | null> {
  const guardado = await db.orm.public.Entrenamiento.where({ usuarioId, fecha: hoy })
    .select("nombre", "cubreFecha", "iniciadoEn", "terminadoEn")
    .include("ejercicios", (realizados) =>
      realizados
        .select("seriesObjetivo", "repsMin", "repsMax", "nota")
        .orderBy((realizado) => realizado.orden.asc())
        .include("ejercicio", conUltimaVez(hoy))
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
    recupera: cubreFecha === hoy ? null : cubreFecha,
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
async function leerPlanes(ids: string[], hoy: Fecha): Promise<Map<string, DiaPlaneado>> {
  if (ids.length === 0) return new Map();

  const dias = await db.orm.public.DiaRutina.select("id", "nombre")
    .where((dia) => dia.id.in(ids))
    .include("ejercicios", (planeados) =>
      planeados
        .select("series", "repsMin", "repsMax")
        .orderBy((planeado) => planeado.orden.asc())
        .include("ejercicio", conUltimaVez(hoy)),
    )
    .all();

  return new Map(
    dias.map(({ id, nombre, ejercicios }) => [
      id,
      { nombre, ejercicios: ejercicios.map(({ ejercicio, ...objetivo }) => ({ ...conocer(ejercicio), ...objetivo })) },
    ]),
  );
}

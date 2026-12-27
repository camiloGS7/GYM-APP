import "server-only"; // si una pantalla del navegador lo importa, la app no se construye
import { contarRacha, faltaPorRecuperar, planDe, semanaDe } from "@/lib/asistencia";
import { diaEnBogota, sumarDias, type Fecha } from "@/lib/fechas";
import type { DiaPlaneado, Hoy } from "@/lib/hoy";
import { db } from "@/prisma/db";
import { exigirSesion } from "./sesion";

// Arma la pantalla Hoy con lo que hay en la base. Devuelve null si todavía no tienes rutina.
export async function leerHoy(): Promise<Hoy | null> {
  // Depende de quien visita, así que lo que sigue nunca se hace al construir la app.
  const usuario = await exigirSesion();
  const hoy = diaEnBogota(new Date());

  // Una después de otra, para que las dos usen la conexión que ya abrió la revisión de la sesión.
  // A la vez necesitarían una segunda, y abrirla tarda más que la consulta.
  const rutinas = await leerRutinas(usuario.id);
  const entrenamientos = await leerEntrenamientos(usuario.id);
  const diaHoy = planDe(rutinas, hoy);
  if (!diaHoy) return null;

  const cubiertos = new Map(entrenamientos.map(({ fecha, cubreFecha }) => [cubreFecha, fecha]));
  const registro = { hoy, rutinas, cubiertos };
  const fechaFalta = faltaPorRecuperar(registro);
  const diaFalta = fechaFalta ? planDe(rutinas, fechaFalta) : undefined;
  const diaManana = planDe(rutinas, sumarDias(hoy, 1));

  const dias = [diaHoy, diaFalta, diaManana].filter((dia) => dia !== undefined);
  const planes = await leerPlanes(dias.filter(({ esDescanso }) => !esDescanso).map(({ id }) => id), hoy);
  const planHoy = planes.get(diaHoy.id);
  const planFalta = diaFalta && planes.get(diaFalta.id);

  return {
    usuario,
    fecha: hoy,
    esEjemplo: [...rutinas, ...entrenamientos].some(({ esEjemplo }) => esEjemplo),
    racha: contarRacha(registro),
    semana: semanaDe(registro),
    plan: planHoy && planHoy.ejercicios.length > 0 ? planHoy : null,
    sinEjercicios: planHoy && planHoy.ejercicios.length === 0 ? planHoy.nombre : null,
    falta: fechaFalta && planFalta ? { ...planFalta, fecha: fechaFalta } : null,
    manana: (diaManana && planes.get(diaManana.id)) ?? null,
    entrenamiento: null,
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

// Los ejercicios de esos días, cada uno con sus series de la última vez que lo hiciste,
// sin importar en qué día de la semana ni con qué rutina. No filtra por persona porque los días ya
// salieron de tus rutinas, y de ellos solo cuelga lo tuyo.
async function leerPlanes(ids: string[], hoy: Fecha): Promise<Map<string, DiaPlaneado>> {
  if (ids.length === 0) return new Map();

  const dias = await db.orm.public.DiaRutina.select("id", "nombre")
    .where((dia) => dia.id.in(ids))
    .include("ejercicios", (planeados) =>
      planeados
        .select("series", "repsMin", "repsMax")
        .orderBy((planeado) => planeado.orden.asc())
        .include("ejercicio", (ejercicio) =>
          ejercicio
            .select("id", "nombre", "usaPeso", "saltoKg", "nota")
            .include("realizados", (realizados) =>
              realizados
                .select("id")
                .where((realizado) => realizado.series.some())
                .where((realizado) => realizado.entrenamiento.some((dia) => dia.fecha.lt(hoy)))
                .orderBy((realizado) => realizado.entrenamiento.fecha.desc())
                .limit(1)
                .include("series", (series) =>
                  series.select("pesoKg", "repeticiones", "rir").orderBy((serie) => serie.numero.asc()),
                ),
            ),
        ),
    )
    .all();

  return new Map(
    dias.map(({ id, nombre, ejercicios }) => [
      id,
      {
        nombre,
        ejercicios: ejercicios.map(({ ejercicio, ...objetivo }) => {
          // Nunca es null: la clave foránea no deja borrar un ejercicio que está en una rutina.
          const { saltoKg, realizados, ...datos } = ejercicio!;
          return {
            ...datos,
            ...objetivo,
            // La base guarda decimales exactos y los entrega como texto: "102.50"
            saltoKg: Number(saltoKg),
            anteriores: (realizados[0]?.series ?? []).map(({ pesoKg, ...serie }) => ({
              ...serie,
              pesoKg: pesoKg === null ? null : Number(pesoKg),
            })),
          };
        }),
      },
    ]),
  );
}

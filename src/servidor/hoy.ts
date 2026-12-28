import "server-only"; // si una pantalla del navegador lo importa, la app no se construye
import { contarRacha, faltaPorRecuperar, mejorRacha, planDe, semanaDe } from "@/lib/asistencia";
import { diaEnBogota, sumarDias } from "@/lib/fechas";
import type { Hoy } from "@/lib/hoy";
import { db } from "@/prisma/db";
import { leerAlternativas, leerEntrenamiento, leerEntrenamientos, leerPlanes, leerRutinas } from "./lecturas";
import { exigirSesion } from "./sesion";

// Arma la pantalla Hoy con lo que hay en la base. Devuelve null si todavía no tienes rutina.
export async function leerHoy(): Promise<Hoy | null> {
  // Depende de quien visita, así que lo que sigue nunca se hace al construir la app.
  const usuario = await exigirSesion();
  const ahora = new Date();
  const hoy = diaEnBogota(ahora);

  // Una después de otra, para que las dos usen la conexión que ya abrió la revisión de la sesión.
  // A la vez necesitarían una segunda, y abrirla tarda más que la consulta.
  const rutinas = await leerRutinas(db.orm.public, usuario.id);
  const entrenamientos = await leerEntrenamientos(db.orm.public, usuario.id);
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

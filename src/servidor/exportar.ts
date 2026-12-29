import "server-only";
import { exportar, type Exportacion } from "@/lib/exportar";
import { diaEnBogota } from "@/lib/fechas";
import { db } from "@/prisma/db";
import { leerMotivos } from "./historial";
import { conPeso, leerMediciones } from "./lecturas";
import { exigirSesion } from "./sesion";

// Todo lo que has registrado, ya escrito como archivo: así está listo antes de que toques el botón. El iPhone solo
// abre su menú de compartir si es justo al tocar, sin nada que esperar.
export async function leerExportacion(): Promise<Exportacion> {
  const { id: usuarioId } = await exigirSesion();
  const ahora = new Date();
  const entrenamientos = await db.orm.public.Entrenamiento.where({ usuarioId })
    .select("fecha", "nombre")
    .orderBy((entrenamiento) => entrenamiento.fecha.asc())
    .include("ejercicios", (hechos) =>
      hechos
        .select("nota")
        .orderBy((hecho) => hecho.orden.asc())
        .include("ejercicio", (ejercicio) => ejercicio.select("nombre", "grupo"))
        .include("series", (series) =>
          series.select("pesoKg", "repeticiones", "rir").orderBy((serie) => serie.numero.asc()),
        ),
    )
    .all();
  const series = entrenamientos.flatMap(({ fecha, nombre, ejercicios }) =>
    ejercicios.flatMap(({ ejercicio, nota, series }) =>
      series.map((serie, i) => ({
        ...conPeso(serie),
        numero: i + 1, // como se ve en la app: si borraste una, las demás suben un puesto
        fecha,
        entrenamiento: nombre,
        ejercicio: ejercicio!.nombre,
        grupo: ejercicio!.grupo,
        nota,
      })),
    ),
  );
  const tomas = await db.orm.public.Toma.where({ usuarioId })
    .groupBy("fecha")
    .aggregate((suyas) => ({ ml: suyas.sum("ml") }));
  const agua = tomas.map(({ fecha, ml }) => ({ fecha, ml: Number(ml) }));
  const mediciones = await leerMediciones(usuarioId);
  const faltas = await leerMotivos(usuarioId);

  return {
    leidoEn: ahora.getTime(),
    nombre: `gym-${diaEnBogota(ahora)}.csv`,
    texto: exportar({ series, agua, mediciones, faltas }),
    cuenta: { series: series.length, agua: agua.length, medidas: mediciones.length, faltas: faltas.length },
  };
}

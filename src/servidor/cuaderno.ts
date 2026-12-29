import "server-only"; // si una pantalla del navegador lo importa, la app no se construye
import { unstable_rethrow } from "next/navigation";
import { planDe, vigentesDesde } from "@/lib/asistencia";
import type { Cuaderno } from "@/lib/cuaderno";
import { diaEnBogota, lunesDe, sumarDias } from "@/lib/fechas";
import { db } from "@/prisma/db";
import { leerAgua } from "./agua";
import {
  leerCifras,
  leerEjercicios,
  leerEntrenamiento,
  leerEntrenamientos,
  leerPlaneados,
  leerRutinas,
} from "./lecturas";
import { exigirSesion, type Usuario } from "./sesion";

// El de quien tiene la sesión abierta. Undefined si la base no responde: no te deja sin app, sigues con la copia que
// hay en este navegador.
export async function abrirCuaderno() {
  try {
    const usuario = await exigirSesion();
    return { usuario, cuaderno: await leerCuaderno(usuario) };
  } catch (error) {
    unstable_rethrow(error); // sin sesión, Next.js te está llevando a Entrar
    console.error(error);
    return undefined;
  }
}

// Todo lo que el teléfono necesita para saber qué toca, hoy y los días que vienen. Null si aún no tienes rutina.
export async function leerCuaderno({ id, nombre }: Usuario): Promise<Cuaderno | null> {
  const ahora = new Date();
  const hoy = diaEnBogota(ahora);

  // Una después de otra, para que todas usen la conexión que ya abrió la revisión de la sesión.
  // A la vez necesitarían otras, y abrirlas tarda más que la consulta.
  const rutinas = await leerRutinas(db.orm.public, id);
  if (!planDe(rutinas, hoy)) return null;
  const entrenamientos = await leerEntrenamientos(db.orm.public, id);
  const entrenaste = entrenamientos.some(({ fecha }) => fecha === hoy);
  const cifras = await leerCifras(id, sumarDias(hoy, -1));
  // Las rutinas de antes solo cuentan para la racha. Una falta se recupera en la misma semana.
  const dias = vigentesDesde(rutinas, lunesDe(hoy)).flatMap((rutina) => rutina.dias);

  return {
    usuario: { id, nombre },
    hoy,
    leidoEn: ahora.getTime(),
    esEjemplo: [...rutinas, ...entrenamientos].some(({ esEjemplo }) => esEjemplo),
    rutinas: rutinas.map(({ vigenteDesde, dias }) => ({ vigenteDesde, dias })),
    planes: await leerPlaneados(dias.map(({ id }) => id)),
    entrenamientos: entrenamientos.map(({ fecha, cubreFecha, nombre }) => {
      return { fecha, cubreFecha, nombre, cifras: cifras.dias.get(fecha) };
    }),
    catalogo: (await leerEjercicios(id)).map((ejercicio) => {
      return { ...ejercicio, mejor: cifras.mejores.get(ejercicio.id) ?? null };
    }),
    entrenamiento: entrenaste ? await leerEntrenamiento(id, hoy) : null,
    agua: await leerAgua(id, hoy),
  };
}

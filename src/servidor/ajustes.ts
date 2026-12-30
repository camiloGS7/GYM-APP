import "server-only";
import type { Ajustes } from "@/lib/copias";
import { db } from "@/prisma/db";
import { leerAjustesDeAgua } from "./agua";
import { estaActivo, leerAjustesDeAvisos } from "./avisos";
import { leerCatalogo } from "./ejercicios";
import { clavePublica } from "./envio";
import { leerRutina } from "./rutina";
import type { Visita } from "./sesion";

// Todo lo que se ve en Ajustes, en una sola lectura: ir de una pantalla a otra no la repite.
export async function leerAjustes({ id, sesionId }: Visita): Promise<Ajustes> {
  const leidoEn = Date.now();
  const { hoy, ultima, desde, semana } = await leerRutina(db.orm.public, id);
  return {
    usuarioId: id,
    hoy,
    leidoEn,
    semana,
    catalogo: await leerCatalogo(id),
    sinRutina: ultima === null,
    esEjemplo: ultima?.esEjemplo ?? false,
    desde,
    agua: await leerAjustesDeAgua(id),
    avisos: {
      ajustes: await leerAjustesDeAvisos(id),
      activo: await estaActivo(sesionId),
      clave: clavePublica(),
    },
  };
}

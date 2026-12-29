import "server-only";
import { estaVacia } from "@/lib/medidas";
import type { Progreso } from "@/lib/progreso";
import { leerMediciones, leerRegistro, leerSesiones } from "./lecturas";
import { exigirSesion } from "./sesion";
import { enTurno } from "./turno";
import type { MedidasGuardadas } from "./validar";

// Todas tus series y tus medidas. Las gráficas, los récords y la semana los calcula el navegador, con las mismas
// reglas que usa al entrenar.
export async function leerProgreso(): Promise<Progreso> {
  const { id } = await exigirSesion();
  return { ...(await leerRegistro(id)), ejercicios: await leerSesiones(id), mediciones: await leerMediciones(id) };
}

// Deja ese día con estas medidas y nada más. Si las borraste todas, borra el registro.
export async function guardarMedidas(usuarioId: string, { fecha, ...medidas }: MedidasGuardadas) {
  await enTurno(usuarioId, async (t) => {
    const suya = t.Medicion.where({ usuarioId, fecha });
    if (estaVacia(medidas)) {
      await suya.deleteAll();
      return;
    }
    const { pesoKg, cinturaCm, pechoCm, brazoCm, musloCm } = medidas;
    const texto = (valor: number | null) => (valor === null ? null : String(valor));
    const fila = {
      pesoKg: texto(pesoKg),
      cinturaCm: texto(cinturaCm),
      pechoCm: texto(pechoCm),
      brazoCm: texto(brazoCm),
      musloCm: texto(musloCm),
      esEjemplo: false, // si era de ejemplo, pasa a ser tuya
    };
    if ((await suya.updateAndCount(fila)) === 0) await t.Medicion.create({ ...fila, usuarioId, fecha });
  });
}

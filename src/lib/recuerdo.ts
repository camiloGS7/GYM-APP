import type { Envio } from "./cola";
import type { EnCurso } from "./sincronizar";

// Una copia, en este navegador, de lo que falta por guardar y del entrenamiento que tienes abierto. La memoria
// de la app se pierde al cerrarla, cuando el iPhone la quita para liberar espacio y cuando se publica otra
// versión. Con esta copia, sigues donde ibas y lo que faltaba se envía.

export type Recuerdo = { envios: Envio[]; enCurso: EnCurso | null };

// Súbelo cuando cambie la forma de EnCurso, y no se usará lo que dejó la versión anterior. Los envíos no lo
// necesitan: el servidor acepta también los de antes.
export const FORMATO = 1;

// Cada cuenta tiene su copia. Si otra entra en este navegador no la ve, y lo que falta espera a su dueño.
const claveEnvios = (usuarioId: string) => `gym:envios:${usuarioId}`;
const claveEnCurso = (usuarioId: string) => `gym:en-curso:${usuarioId}`;

export function recordar(usuarioId: string): Recuerdo {
  const copia = leer(claveEnCurso(usuarioId));
  return {
    envios: leer(claveEnvios(usuarioId)) ?? [],
    enCurso: copia?.formato === FORMATO ? copia.enCurso : null,
  };
}

export function copiarEnvios(usuarioId: string, envios: Envio[]) {
  escribir(claveEnvios(usuarioId), envios.length > 0 ? envios : null);
}

export function copiarEnCurso(usuarioId: string, enCurso: EnCurso | null) {
  escribir(claveEnCurso(usuarioId), enCurso && { formato: FORMATO, enCurso });
}

// El navegador puede negarse a guardar o devolver algo a medias. La app sigue igual, solo que sin copia.
function leer(clave: string) {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? "null");
  } catch {
    return null;
  }
}

function escribir(clave: string, valor: unknown) {
  try {
    if (valor === null) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify(valor));
  } catch {}
}

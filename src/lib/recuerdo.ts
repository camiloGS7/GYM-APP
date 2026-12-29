import type { Envio } from "./cola";
import type { Cuaderno } from "./cuaderno";
import type { EnCurso } from "./sincronizar";

// Una copia, en este navegador, de lo que falta por guardar, del entrenamiento que tienes abierto y del cuaderno.
// La memoria de la app se pierde al cerrarla, cuando el iPhone la quita para liberar espacio y cuando se publica
// otra versión. Con esta copia sigues donde ibas, aunque no haya señal, y lo que faltaba se envía cuando vuelve.

export type Recuerdo = { envios: Envio[]; enCurso: EnCurso | null; cuaderno: Cuaderno | null };

// Súbelo cuando cambie la forma de EnCurso o de Cuaderno, y no se usará lo que dejó la versión anterior. Los
// envíos no lo necesitan: el servidor acepta también los de antes.
export const FORMATO = 2;

// Cada cuenta tiene su copia. Si otra entra en este navegador no la ve, y lo que falta espera a su dueño.
const claveEnvios = (usuarioId: string) => `gym:envios:${usuarioId}`;
const claveEnCurso = (usuarioId: string) => `gym:en-curso:${usuarioId}`;
const claveCuaderno = (usuarioId: string) => `gym:cuaderno:${usuarioId}`;
// La última cuenta que entró: sin señal no hay a quién preguntarle de quién es la sesión.
const CUENTA = "gym:cuenta";

export function recordar(usuarioId: string): Recuerdo {
  const abierto = leer(claveEnCurso(usuarioId));
  const copia = leer(claveCuaderno(usuarioId));
  return {
    envios: leer(claveEnvios(usuarioId)) ?? [],
    enCurso: abierto?.formato === FORMATO ? abierto.enCurso : null,
    cuaderno: copia?.formato === FORMATO ? copia.cuaderno : null,
  };
}

export function ultimaCuenta(): string | null {
  return leer(CUENTA);
}

export function recordarCuenta(usuarioId: string | null) {
  escribir(CUENTA, usuarioId);
}

export function copiarEnvios(usuarioId: string, envios: Envio[]) {
  escribir(claveEnvios(usuarioId), envios.length > 0 ? envios : null);
}

export function copiarEnCurso(usuarioId: string, enCurso: EnCurso | null) {
  escribir(claveEnCurso(usuarioId), enCurso && { formato: FORMATO, enCurso });
}

export function copiarCuaderno(usuarioId: string, cuaderno: Cuaderno) {
  escribir(claveCuaderno(usuarioId), { formato: FORMATO, cuaderno });
}

// Al cerrar la sesión no queda nada tuyo en este navegador. Lo que falta por enviar no se borra: es lo único que
// la base no tiene.
export function olvidar(usuarioId: string) {
  for (const clave of [claveEnCurso(usuarioId), claveCuaderno(usuarioId), CUENTA]) escribir(clave, null);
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

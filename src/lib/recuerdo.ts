import type { Envio } from "./cola";
import type { Copiada, Copias, Leido } from "./copias";
import type { Cuaderno } from "./cuaderno";
import type { EnCurso } from "./sincronizar";

// Una copia, en este navegador, de lo que falta por guardar, del entrenamiento que tienes abierto y de lo último que
// llegó para cada pestaña. La memoria de la app se pierde al cerrarla, cuando el iPhone la quita para liberar espacio y
// cuando se publica otra versión. Con esta copia la app abre al instante donde ibas, haya señal o no, y lo que faltaba
// se envía cuando vuelve.

export type Recuerdo = { envios: Envio[]; enCurso: EnCurso | null; cuaderno: Cuaderno | null; copias: Copias };

// Súbelo cuando cambie la forma de EnCurso o de Cuaderno, y no se usará lo que dejó la versión anterior. Los
// envíos no lo necesitan: el servidor acepta también los de antes.
export const FORMATO = 2;
// Lo mismo para Historial, Progreso y Ajustes. Va aparte: cambiar una de ellas no tira tu entrenamiento abierto.
export const FORMATO_COPIAS = 1;

// Cada cuenta tiene su copia. Si otra entra en este navegador no la ve, y lo que falta espera a su dueño.
const claveEnvios = (usuarioId: string) => `gym:envios:${usuarioId}`;
const claveEnCurso = (usuarioId: string) => `gym:en-curso:${usuarioId}`;
const claveCuaderno = (usuarioId: string) => `gym:cuaderno:${usuarioId}`;
const claveCopia = (lectura: Copiada, usuarioId: string) => `gym:${lectura}:${usuarioId}`;
const COPIADAS: Copiada[] = ["historial", "progreso", "ajustes"];
// La última cuenta que entró: sin señal no hay a quién preguntarle de quién es la sesión.
const CUENTA = "gym:cuenta";

export function recordar(usuarioId: string): Recuerdo {
  const abierto = leer(claveEnCurso(usuarioId));
  const copia = leer(claveCuaderno(usuarioId));
  const copiaDe = (lectura: Copiada) => {
    const guardada = leer(claveCopia(lectura, usuarioId));
    return guardada?.formato === FORMATO_COPIAS ? guardada.datos : null;
  };
  return {
    envios: leer(claveEnvios(usuarioId)) ?? [],
    enCurso: abierto?.formato === FORMATO ? abierto.enCurso : null,
    cuaderno: copia?.formato === FORMATO ? copia.cuaderno : null,
    copias: { historial: copiaDe("historial"), progreso: copiaDe("progreso"), ajustes: copiaDe("ajustes") },
  };
}

export function ultimaCuenta(): string | null {
  return leer(CUENTA);
}

export function recordarCuenta(usuarioId: string | null) {
  escribir(CUENTA, usuarioId);
}

export function copiarEnvios(usuarioId: string, envios: Envio[]) {
  hacerSitio(usuarioId, claveEnvios(usuarioId), envios.length > 0 ? envios : null);
}

export function copiarEnCurso(usuarioId: string, enCurso: EnCurso | null) {
  hacerSitio(usuarioId, claveEnCurso(usuarioId), enCurso && { formato: FORMATO, enCurso });
}

// Null: ya no tienes rutina
export function copiarCuaderno(usuarioId: string, cuaderno: Cuaderno | null) {
  hacerSitio(usuarioId, claveCuaderno(usuarioId), cuaderno && { formato: FORMATO, cuaderno });
}

export function copiarLectura(usuarioId: string, { lectura, datos }: Leido<Copiada>) {
  escribir(claveCopia(lectura, usuarioId), { formato: FORMATO_COPIAS, datos });
}

// Al cerrar la sesión no queda nada tuyo en este navegador. Lo que falta por enviar no se borra: es lo único que
// la base no tiene.
export function olvidar(usuarioId: string) {
  for (const clave of [claveEnCurso(usuarioId), claveCuaderno(usuarioId), CUENTA]) escribir(clave, null);
  olvidarCopias(usuarioId);
}

function olvidarCopias(usuarioId: string) {
  for (const lectura of COPIADAS) escribir(claveCopia(lectura, usuarioId), null);
}

// Lo que haces al entrenar solo está aquí hasta que se envía, y sin el cuaderno no podrías entrenar sin señal: tienen
// que caber. Si el navegador ya no da más espacio, salen las copias de las otras pestañas.
function hacerSitio(usuarioId: string, clave: string, valor: unknown) {
  if (escribir(clave, valor)) return;
  olvidarCopias(usuarioId);
  escribir(clave, valor);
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
    return true;
  } catch {
    return false;
  }
}

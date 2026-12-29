import { limpiar } from "./ejercicios";
import type { Hoy } from "./hoy";

// El agua del día. Se guarda cada toma y el total se calcula, así que deshacer es quitar la última.

// El id lo crea el teléfono, como el de una serie.
export type Toma = { id: string; ml: number; tomadaEn: string };

export type Envase = { nombre: string; ml: number };

export type AjustesAgua = {
  metaEntreno: number; // en ml, los días que entrenas
  metaDescanso: number;
  envases: Envase[]; // cada uno es un botón en Hoy
};

export const BOTELLA = 700;

// Con esto empieza cada cuenta: tres botellas al día y una más si entrenas, por el sudor.
export const AGUA_INICIAL: AjustesAgua = {
  metaEntreno: 4 * BOTELLA,
  metaDescanso: 3 * BOTELLA,
  envases: [
    { nombre: "Owala", ml: BOTELLA },
    { nombre: "Media botella", ml: BOTELLA / 2 },
    { nombre: "Vaso", ml: 200 },
  ],
};

// En ml. La base tiene límites iguales o más amplios.
export const LIMITES_AGUA = { meta: [700, 6000], envase: [50, 3000] } as const;
export const MAXIMO_ENVASES = 6;
export const LARGO_ENVASE = 20;

// Un envase siempre tiene nombre
export function comoSeGuarda({ envases, ...metas }: AjustesAgua): AjustesAgua {
  return { ...metas, envases: envases.map(({ nombre, ml }) => ({ nombre: limpiar(nombre) || "Envase", ml })) };
}

export function mismosAjustes(a: AjustesAgua, b: AjustesAgua) {
  return (
    a.metaEntreno === b.metaEntreno &&
    a.metaDescanso === b.metaDescanso &&
    a.envases.length === b.envases.length &&
    a.envases.every(({ nombre, ml }, i) => nombre === b.envases[i].nombre && ml === b.envases[i].ml)
  );
}

// Lo que cambia en la base al tocar un botón
export type CambioAgua = { tipo: "tomar"; toma: Toma } | { tipo: "deshacer"; tomaId: string };

// Repetirlo da lo mismo que hacerlo una vez.
export function aplicarAgua(tomas: Toma[], cambio: CambioAgua): Toma[] {
  if (cambio.tipo === "deshacer") return tomas.filter(({ id }) => id !== cambio.tomaId);
  return tomas.some(({ id }) => id === cambio.toma.id) ? tomas : [...tomas, cambio.toma];
}

export function sumarAgua(tomas: Toma[]) {
  return tomas.reduce((suma, { ml }) => suma + ml, 0);
}

// Un descanso en el que recuperas una falta también es día de entrenamiento, desde la primera serie.
export function metaDeAgua({ metaEntreno, metaDescanso }: AjustesAgua, hoy: Pick<Hoy, "plan" | "entrenamiento">) {
  return hoy.plan || hoy.entrenamiento ? metaEntreno : metaDescanso;
}

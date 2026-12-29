import type { Fecha } from "./fechas";
import { conMayuscula, escribirNumero, leerNumero, redondear } from "./formato";

// Tu peso y tus medidas. Hay un registro por día como máximo, y en cada uno anotas solo lo que mediste.

const CONTORNO = { unidad: "cm", limites: [10, 250] } as const;

export const MEDIDAS = {
  pesoKg: { nombre: "Peso", unidad: "kg", limites: [20, 300] },
  cinturaCm: { nombre: "Cintura", ...CONTORNO },
  pechoCm: { nombre: "Pecho", ...CONTORNO },
  brazoCm: { nombre: "Brazo", ...CONTORNO },
  musloCm: { nombre: "Muslo", ...CONTORNO },
} as const;

export type Medida = keyof typeof MEDIDAS;
export const LISTA_MEDIDAS = Object.keys(MEDIDAS) as Medida[];

export type Medidas = Record<Medida, number | null>; // null: no la mediste
export type Medicion = { fecha: Fecha } & Medidas;

// Todas las veces que la anotaste, en orden
export function vecesQueMediste(mediciones: Medicion[], medida: Medida) {
  return mediciones.flatMap(({ fecha, [medida]: valor }) => (valor === null ? [] : [{ fecha, valor }]));
}

// La última y cuánto cambió desde la primera. Null si nunca la has anotado.
export function ultimaMedida(mediciones: Medicion[], medida: Medida) {
  const veces = vecesQueMediste(mediciones, medida);
  const ultima = veces.at(-1);
  if (!ultima) return null;
  const [primera] = veces;
  const cambio = veces.length > 1 ? { valor: redondear(ultima.valor - primera.valor), desde: primera.fecha } : null;
  return { ...ultima, cambio };
}

// "73,8 kg, cintura 82 cm"
export function resumirMedidas(medidas: Medidas) {
  const partes = LISTA_MEDIDAS.flatMap((medida) => {
    const valor = medidas[medida];
    if (valor === null) return [];
    const { nombre, unidad } = MEDIDAS[medida];
    const cuanto = `${escribirNumero(valor)} ${unidad}`;
    return [medida === "pesoKg" ? cuanto : `${nombre.toLowerCase()} ${cuanto}`];
  });
  return conMayuscula(partes.join(", "));
}

export type Campos = Record<Medida, string>; // lo que escribes

export function escribirCampos(medidas: Medidas): Campos {
  const escribir = (valor: number | null) => (valor === null ? "" : escribirNumero(valor));
  return Object.fromEntries(LISTA_MEDIDAS.map((medida) => [medida, escribir(medidas[medida])])) as Campos;
}

export function leerMedidas(campos: Campos): Medidas {
  const leer = (medida: Medida) => (campos[medida].trim() ? leerNumero(campos[medida]) : null);
  return Object.fromEntries(LISTA_MEDIDAS.map((medida) => [medida, leer(medida)])) as Medidas;
}

export function estaVacia(medidas: Medidas) {
  return LISTA_MEDIDAS.every((medida) => medidas[medida] === null);
}

// La primera que no puede ser, como un peso de 7,38
export function fueraDeRango(medidas: Medidas): Medida | undefined {
  return LISTA_MEDIDAS.find((medida) => {
    const valor = medidas[medida];
    const [minimo, maximo] = MEDIDAS[medida].limites;
    return valor !== null && (valor < minimo || valor > maximo);
  });
}

import { GRUPOS, type Grupo } from "./ejercicios";
import type { Serie } from "./entrenamiento";
import type { Fecha } from "./fechas";
import { MOTIVOS, type MotivoDeFalta } from "./historial";
import type { Medicion } from "./medidas";

// Tu historial en un archivo para llevártelo: una sola tabla, que abren Excel, Numbers y Google Sheets.

// Lo que recibe la pantalla: el archivo ya escrito y cuánto lleva
export type Exportacion = {
  leidoEn: number;
  nombre: string;
  texto: string;
  cuenta: Record<"series" | "agua" | "medidas" | "faltas", number>; // de las series, cuántas; de lo demás, los días
};

export type ParaExportar = {
  series: SerieExportada[]; // en el orden en que las hiciste
  agua: { fecha: Fecha; ml: number }[]; // el total de cada día
  mediciones: Medicion[];
  faltas: MotivoDeFalta[];
};

export type SerieExportada = Serie & {
  fecha: Fecha;
  entrenamiento: string;
  ejercicio: string;
  grupo: Grupo;
  numero: number;
  nota: string | null; // la de ese día
};

const COLUMNAS = {
  fecha: "Fecha",
  tipo: "Tipo",
  entrenamiento: "Entrenamiento",
  ejercicio: "Ejercicio",
  grupo: "Músculo",
  numero: "Serie",
  pesoKg: "Peso (kg)",
  repeticiones: "Repeticiones",
  rir: "RIR",
  ml: "Agua (ml)",
  pesoCorporal: "Peso corporal (kg)",
  cinturaCm: "Cintura (cm)",
  pechoCm: "Pecho (cm)",
  brazoCm: "Brazo (cm)",
  musloCm: "Muslo (cm)",
  nota: "Nota",
};

type Celda = string | number | null | undefined;
type Fila = { fecha: Fecha; tipo: string } & { [columna in keyof typeof COLUMNAS]?: Celda };

export function exportar({ series, agua, mediciones, faltas }: ParaExportar) {
  const filas: Fila[] = [
    ...series.map((serie) => ({ ...serie, tipo: "Serie", grupo: GRUPOS[serie.grupo] })),
    ...agua.map((dia) => ({ ...dia, tipo: "Agua" })),
    ...mediciones.map(({ pesoKg, ...medidas }) => ({ ...medidas, tipo: "Medidas", pesoCorporal: pesoKg })),
    ...faltas.map(({ fecha, motivo, detalle }) => {
      return { fecha, tipo: "Falta", nota: detalle ? `${MOTIVOS[motivo]}: ${detalle}` : MOTIVOS[motivo] };
    }),
  ];
  // Las del mismo día quedan en ese orden.
  const enOrden = filas.toSorted((a, b) => (a.fecha === b.fecha ? 0 : a.fecha < b.fecha ? -1 : 1));
  const columnas = Object.keys(COLUMNAS) as (keyof typeof COLUMNAS)[];
  const renglones = [Object.values(COLUMNAS), ...enOrden.map((fila) => columnas.map((columna) => fila[columna]))];
  return renglones.map((celdas) => `${celdas.map(escribirCelda).join(";")}\r\n`).join("");
}

// En español, Excel separa las columnas con punto y coma, y los decimales con coma.
function escribirCelda(celda: Celda) {
  if (typeof celda === "number") return String(celda).replace(".", ",");
  if (!celda) return "";
  // Una nota como "-2 reps" la tomaría por una fórmula. La comilla le dice que es texto.
  const texto = /^[=+\-@\t\r]/.test(celda) ? `'${celda}` : celda;
  return /[";\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

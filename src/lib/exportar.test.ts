import { describe, expect, test } from "vitest";
import { exportar, type ParaExportar, type SerieExportada } from "./exportar";

const NADA: ParaExportar = { series: [], agua: [], mediciones: [], faltas: [] };
const serie = (cambios: Partial<SerieExportada> = {}): SerieExportada => ({
  fecha: "2026-12-28",
  entrenamiento: "Pierna",
  ejercicio: "Prensa",
  grupo: "cuadriceps",
  numero: 1,
  pesoKg: 82.5,
  repeticiones: 12,
  rir: 1,
  nota: null,
  ...cambios,
});

const CABECERA =
  "Fecha;Tipo;Entrenamiento;Ejercicio;Músculo;Serie;Peso (kg);Repeticiones;RIR;Agua (ml);Peso corporal (kg);" +
  "Cintura (cm);Pecho (cm);Brazo (cm);Muslo (cm);Nota";
// Sin la cabecera
const filas = (datos: Partial<ParaExportar>) => exportar({ ...NADA, ...datos }).split("\r\n").slice(1, -1);

describe("tu historial en un archivo", () => {
  test("empieza con los nombres de las columnas, aunque no haya nada", () => {
    expect(exportar(NADA)).toBe(`${CABECERA}\r\n`);
  });

  test("una fila por serie, con los decimales como los lee Excel en español", () => {
    expect(filas({ series: [serie(), serie({ numero: 2, pesoKg: null, rir: null })] })).toEqual([
      "2026-12-28;Serie;Pierna;Prensa;Cuádriceps;1;82,5;12;1;;;;;;;",
      "2026-12-28;Serie;Pierna;Prensa;Cuádriceps;2;;12;;;;;;;;",
    ]);
  });

  test("un RIR de 0 es un dato, no un hueco", () => {
    expect(filas({ series: [serie({ rir: 0 })] })[0]).toContain(";12;0;");
  });

  test("todo va por fecha: en cada día, primero las series", () => {
    const medidas = { cinturaCm: 81, pechoCm: null, brazoCm: null, musloCm: null };
    const todo = filas({
      series: [serie({ fecha: "2026-12-28" }), serie({ fecha: "2026-12-29" })],
      agua: [
        { fecha: "2026-12-28", ml: 2800 },
        { fecha: "2026-12-30", ml: 350 },
      ],
      mediciones: [{ fecha: "2026-12-28", pesoKg: 73.8, ...medidas }],
      faltas: [{ fecha: "2026-12-29", motivo: "viaje", detalle: "Medellín" }],
    });
    expect(todo.map((fila) => fila.split(";").slice(0, 2).join(" "))).toEqual([
      "2026-12-28 Serie",
      "2026-12-28 Agua",
      "2026-12-28 Medidas",
      "2026-12-29 Serie",
      "2026-12-29 Falta",
      "2026-12-30 Agua",
    ]);
    expect(todo[1]).toBe("2026-12-28;Agua;;;;;;;;2800;;;;;;");
    expect(todo[2]).toBe("2026-12-28;Medidas;;;;;;;;;73,8;81;;;;");
    expect(todo[4]).toBe("2026-12-29;Falta;;;;;;;;;;;;;;Viaje: Medellín");
  });

  test("lo que escribiste no rompe la tabla ni se vuelve una fórmula", () => {
    const nota = (texto: string) => filas({ series: [serie({ nota: texto })] })[0].split(";1;82,5;12;1;;;;;;;")[1];
    expect(nota("molestó; paré")).toBe('"molestó; paré"');
    expect(nota('agarre "neutro"')).toBe('"agarre ""neutro"""');
    expect(nota("-2 reps")).toBe("'-2 reps");
    expect(nota('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(nota("asiento en 4")).toBe("asiento en 4");
  });

  test("una nota de dos renglones sigue en la misma celda", () => {
    expect(exportar({ ...NADA, series: [serie({ nota: "uno\ndos" })] })).toContain(';"uno\ndos"\r\n');
  });
});

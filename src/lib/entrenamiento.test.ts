import { describe, expect, test } from "vitest";
import {
  contarSeries,
  empezar,
  precargar,
  reducir,
  serieAnterior,
  siguientePendiente,
  type Accion,
  type EjercicioPlaneado,
  type Entrenamiento,
  type Serie,
} from "./entrenamiento";

const serie = (pesoKg: number | null, repeticiones: number, rir: number | null = null): Serie => ({
  pesoKg,
  repeticiones,
  rir,
});

const confirmar = (...datos: Parameters<typeof serie>): Accion => ({
  tipo: "confirmar",
  serie: serie(...datos),
});

function ejercicio(nombre: string, series: number, anteriores: Serie[] = []): EjercicioPlaneado {
  return {
    id: nombre,
    nombre,
    series,
    repsMin: 8,
    repsMax: 12,
    usaPeso: true,
    saltoKg: 2.5,
    nota: null,
    anteriores,
  };
}

// Prensa la hiciste antes: 100 kg × 12, 11 y 10. Curl es la primera vez.
const prensa = ejercicio("Prensa", 3, [serie(100, 12, 2), serie(100, 11, 1), serie(100, 10, 1)]);
const pierna = () => empezar("Pierna", [prensa, ejercicio("Curl", 2)]);

const hacer = (inicio: Entrenamiento, ...acciones: Accion[]) => acciones.reduce(reducir, inicio);
const repsHechas = (e: Entrenamiento) => e.ejercicios[e.actual].hechas.map((s) => s.repeticiones);
const panel = (e: Entrenamiento) => precargar(e.ejercicios[e.actual], e.corrigiendo);

describe("confirmar y corregir series", () => {
  test("se confirman en orden y no pasan del total", () => {
    const e = hacer(pierna(), ...[12, 11, 10, 9].map((reps) => confirmar(100, reps)));
    expect(repsHechas(e)).toEqual([12, 11, 10]);
    expect(e.actual).toBe(0); // terminar un ejercicio no cambia de pantalla solo
  });

  test("corregir cambia solo esa serie, aunque el ejercicio ya esté completo", () => {
    const completo = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const corregido = hacer(completo, { tipo: "corregir", posicion: 1 }, confirmar(95, 8, 3));
    expect(repsHechas(corregido)).toEqual([12, 8, 10]);
    expect(corregido.corrigiendo).toBeNull();
  });

  test("no se puede corregir una serie que no has hecho", () => {
    const e = pierna();
    expect(reducir(e, { tipo: "corregir", posicion: 0 })).toBe(e);
  });

  test("siguiente va al primer ejercicio sin terminar", () => {
    const prensaHecha = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const enCurl = reducir(prensaHecha, { tipo: "siguiente" });
    expect(enCurl.actual).toBe(1);

    const todo = hacer(enCurl, confirmar(20, 10), confirmar(20, 9));
    expect(siguientePendiente(todo)).toBe(-1);
    expect(contarSeries(todo)).toEqual({ hechas: 5, total: 5 });
  });

  test("el estado anterior no se modifica: se devuelve uno nuevo", () => {
    const antes = pierna();
    const despues = reducir(antes, confirmar(100, 12));
    expect(antes.ejercicios[0].hechas).toEqual([]);
    expect(despues.ejercicios[1]).toBe(antes.ejercicios[1]); // lo que no cambió se comparte
  });
});

describe("lo que aparece ya escrito", () => {
  test("la misma serie de la última vez, con el RIR vacío", () => {
    expect(panel(pierna())).toEqual(serie(100, 12));
    expect(panel(hacer(pierna(), confirmar(100, 12, 2)))).toEqual(serie(100, 11));
  });

  test("si cambias el peso, repite lo de hoy hasta que vuelvas al anterior", () => {
    const masPeso = hacer(pierna(), confirmar(102.5, 9));
    expect(panel(masPeso)).toEqual(serie(102.5, 9));
    expect(panel(hacer(masPeso, confirmar(100, 11)))).toEqual(serie(100, 10));
  });

  test("la primera vez no propone peso, solo el mínimo de repeticiones", () => {
    const enCurl = { ...pierna(), actual: 1 };
    expect(panel(enCurl)).toEqual(serie(null, 8));
    expect(panel(hacer(enCurl, confirmar(20, 10)))).toEqual(serie(20, 10));
  });

  test("si hoy haces más series que la última vez, guía la última de aquel día", () => {
    expect(serieAnterior(prensa, 4)).toEqual(serie(100, 10, 1));
    expect(serieAnterior(ejercicio("Curl", 2), 0)).toBeUndefined();
  });

  test("al corregir, los valores que guardaste, con su RIR", () => {
    const e = hacer(pierna(), confirmar(95, 7, 3), { tipo: "corregir", posicion: 0 });
    expect(panel(e)).toEqual(serie(95, 7, 3));
  });
});

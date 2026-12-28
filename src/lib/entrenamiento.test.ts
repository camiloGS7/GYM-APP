import { describe, expect, test } from "vitest";
import {
  aplicar,
  cambioDe,
  contarSeries,
  empezar,
  posicionActiva,
  precargar,
  reabrir,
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

// Cada serie nueva trae otro id, como en el teléfono
let cuantas = 0;
const ahora = "2027-01-12T23:00:00.000Z";
const confirmar = (...datos: Parameters<typeof serie>): Accion => {
  cuantas += 1;
  return { tipo: "confirmar", serie: serie(...datos), id: `serie-${cuantas}`, ahora };
};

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
const pierna = () => empezar("Pierna", [prensa, ejercicio("Curl", 2)], null, ahora);

const hacer = (inicio: Entrenamiento, ...acciones: Accion[]) => acciones.reduce(reducir, inicio);
const hechas = (e: Entrenamiento) => e.ejercicios[e.actual].hechas;
const repsHechas = (e: Entrenamiento) => hechas(e).map((s) => s.repeticiones);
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

  test("la serie que toca es la que corriges o, si no, la primera sin hacer", () => {
    const e = hacer(pierna(), confirmar(100, 12), confirmar(100, 11));
    expect(posicionActiva(e)).toBe(2);
    expect(posicionActiva(reducir(e, { tipo: "corregir", posicion: 0 }))).toBe(0);
  });

  test("no se puede corregir una serie que no has hecho", () => {
    const e = pierna();
    expect(reducir(e, { tipo: "corregir", posicion: 0 })).toBe(e);
  });

  test("siguiente va al primer ejercicio sin terminar", () => {
    const prensaHecha = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const enCurl = reducir(prensaHecha, { tipo: "siguiente" });
    expect(enCurl.actual).toBe(1);
    expect(hacer(prensaHecha, { tipo: "corregir", posicion: 0 }, { tipo: "siguiente" })).toEqual(enCurl);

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

describe("lo que se guarda en la base", () => {
  const conDos = () => hacer(pierna(), confirmar(100, 12), confirmar(100, 11));

  test("al corregir sigue siendo la misma serie, a la misma hora", () => {
    const antes = conDos();
    const corrigiendo = reducir(antes, { tipo: "corregir", posicion: 0 });
    const cambio = cambioDe(corrigiendo, { tipo: "confirmar", serie: serie(95, 9), id: "otro", ahora: "mucho después" });
    const { id, confirmadaEn } = hechas(antes)[0];
    expect(cambio).toEqual({ tipo: "serie", ejercicioId: "Prensa", serie: { ...serie(95, 9), id, confirmadaEn } });
  });

  test("quitar borra la que corriges y las demás conservan su orden", () => {
    const antes = hacer(conDos(), confirmar(100, 10), { tipo: "corregir", posicion: 1 });
    expect(cambioDe(antes, { tipo: "quitar" })).toEqual({ tipo: "quitar", serieId: hechas(antes)[1].id });
    const despues = reducir(antes, { tipo: "quitar" });
    expect(repsHechas(despues)).toEqual([12, 10]);
    expect(despues.corrigiendo).toBeNull();
  });

  test("sin corregir ninguna, quitar no hace nada", () => {
    const e = conDos();
    expect(cambioDe(e, { tipo: "quitar" })).toBeNull();
    expect(reducir(e, { tipo: "quitar" })).toBe(e);
  });

  test("terminar se puede deshacer", () => {
    const terminado = reducir(conDos(), { tipo: "terminar", ahora });
    expect(terminado.terminadoEn).toBe(ahora);
    expect(reducir(terminado, { tipo: "retomar" }).terminadoEn).toBeNull();
  });

  test("moverse por la pantalla no cambia nada en la base", () => {
    const e = conDos();
    expect(cambioDe(e, { tipo: "corregir", posicion: 0 })).toBeNull();
    expect(cambioDe(e, { tipo: "siguiente" })).toBeNull();
    expect(cambioDe(hacer(e, confirmar(100, 10)), confirmar(100, 9))).toBeNull(); // ya estaban las tres
  });

  test("hacer dos veces el mismo cambio da lo mismo que hacerlo una", () => {
    const e = conDos();
    const corrigiendo = reducir(e, { tipo: "corregir", posicion: 0 });
    const cambios = [cambioDe(e, confirmar(90, 8)), cambioDe(corrigiendo, confirmar(95, 9)), cambioDe(corrigiendo, { tipo: "quitar" })];
    for (const cambio of cambios) {
      const una = aplicar(e, cambio!);
      expect(una).not.toEqual(e);
      expect(aplicar(una, cambio!)).toEqual(una);
    }
  });
});

describe("volver a abrir uno guardado", () => {
  test("sigue en el primer ejercicio que falte", () => {
    const e = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    expect(reabrir(e).actual).toBe(1);
    expect(reabrir(pierna()).actual).toBe(0);
  });

  test("si ya no falta ninguno, en el último", () => {
    const todo = hacer({ ...pierna(), actual: 1 }, confirmar(20, 10), confirmar(20, 9));
    const e = hacer({ ...todo, actual: 0 }, ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    expect(reabrir(e).actual).toBe(1);
  });

  test("si confirmaste de más en otro dispositivo, también cuentan", () => {
    const e = hacer(pierna(), ...[12, 11, 10].map((reps) => confirmar(100, reps)));
    const deMas = aplicar(e, { tipo: "serie", ejercicioId: "Prensa", serie: { ...serie(100, 9), id: "otra", confirmadaEn: ahora } });
    expect(contarSeries(deMas)).toEqual({ hechas: 4, total: 6 });
    expect(siguientePendiente(deMas)).toBe(1);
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
    expect(panel(e)).toMatchObject(serie(95, 7, 3));
  });
});

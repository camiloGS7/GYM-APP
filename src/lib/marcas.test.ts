import { describe, expect, test } from "vitest";
import { empezar, reducir, type EjercicioEnCurso, type EjercicioPlaneado } from "./entrenamiento";
import {
  cuandoSubir,
  describirSubida,
  escribirMedida,
  mejorMarca,
  mejorSerie,
  recordCon,
  recordsDe,
  type Marca,
} from "./marcas";

const serie = (pesoKg: number | null, repeticiones = 10) => ({ pesoKg, repeticiones, rir: null });

const planeado = (id: string, usaPeso = true): EjercicioPlaneado => ({
  id,
  nombre: id,
  grupo: "cuadriceps",
  usaPeso,
  saltoKg: 2.5,
  nota: null,
  anteriores: [],
  series: 3,
  repsMin: 8,
  repsMax: 12,
});

const con = (id: string, hechas: Marca[], usaPeso = true): EjercicioEnCurso => {
  const vacio = empezar("Pierna", [planeado(id, usaPeso)], null, null);
  return hechas.reduce((estado, { pesoKg, repeticiones }, i) => {
    const ahora = "2027-01-12T23:00:00.000Z";
    return reducir(estado, { tipo: "confirmar", serie: { pesoKg, repeticiones, rir: null }, id: `${id}-${i}`, ahora });
  }, vacio).ejercicios[0];
};

describe("tu mejor serie", () => {
  test("es la más pesada y, si empatan, la de más repeticiones", () => {
    expect(mejorSerie([serie(80, 12), serie(100, 6), serie(100, 8)], true)).toEqual(serie(100, 8));
  });

  test("sin peso, la de más repeticiones", () => {
    expect(mejorSerie([serie(null, 12), serie(null, 15)], false)).toEqual(serie(null, 15));
  });

  test("las que no tienen el peso anotado no compiten", () => {
    expect(mejorSerie([serie(null, 20), serie(40, 8)], true)).toEqual(serie(40, 8));
    expect(mejorSerie([serie(null, 20)], true)).toBeNull();
    expect(mejorSerie([], true)).toBeNull();
  });

  test("la marca es la más alta entre la que tenías y la de ahora", () => {
    expect(mejorMarca(100, [serie(80)], true)).toBe(100);
    expect(mejorMarca(100, [serie(102.5)], true)).toBe(102.5);
    expect(mejorMarca(null, [serie(80)], true)).toBe(80);
    expect(mejorMarca(100, [], true)).toBe(100);
    expect(mejorMarca(null, [], true)).toBeNull();
  });
});

describe("récords", () => {
  const marcas = new Map([
    ["prensa", 100],
    ["dominadas", 12],
  ]);

  test("cuenta superar los kilos, no igualarlos ni hacer más repeticiones", () => {
    expect(recordCon(con("prensa", []), serie(102.5, 4), marcas)).toMatchObject({ marca: 102.5, antes: 100 });
    expect(recordCon(con("prensa", []), serie(100, 20), marcas)).toBeNull();
  });

  test("sin peso, cuentan las repeticiones", () => {
    expect(recordCon(con("dominadas", [], false), serie(null, 13), marcas)).toMatchObject({ marca: 13, antes: 12 });
    expect(recordCon(con("dominadas", [], false), serie(null, 12), marcas)).toBeNull();
  });

  test("la primera vez que haces un ejercicio no hay récord", () => {
    expect(recordCon(con("hack", []), serie(60), marcas)).toBeNull();
    expect(recordsDe({ ejercicios: [con("hack", [serie(60)])] }, marcas)).toEqual([]);
  });

  test("una serie sin peso anotado tampoco", () => {
    expect(recordCon(con("prensa", []), serie(null, 30), marcas)).toBeNull();
  });

  test("si repites el peso del récord de hoy no hay otro, y si lo superas sí", () => {
    const conRecord = con("prensa", [serie(102.5)]);
    expect(recordCon(conRecord, serie(102.5), marcas)).toBeNull();
    expect(recordCon(conRecord, serie(105), marcas)).toMatchObject({ marca: 105, antes: 102.5 });
  });

  test("el resumen trae uno por ejercicio, comparado con los días anteriores", () => {
    const ejercicios = [
      con("prensa", [serie(102.5), serie(105), serie(90)]),
      con("dominadas", [serie(null, 10)], false),
    ];
    expect(recordsDe({ ejercicios }, marcas)).toEqual([
      { id: "prensa", nombre: "prensa", usaPeso: true, marca: 105, antes: 100 },
    ]);
  });
});

describe("cuándo subir de peso", () => {
  const subir = (anteriores: Marca[], cambios = {}) => cuandoSubir({ ...planeado("prensa"), anteriores, ...cambios });

  test("cuando hiciste todas las series del plan con el máximo de repeticiones", () => {
    const tope = [serie(80, 12), serie(80, 12), serie(80, 13)];
    expect(subir(tope)).toEqual({ pesoKg: 80, siguienteKg: 82.5, listo: true });
    const casi = [serie(80, 12), serie(80, 12), serie(80, 11)];
    expect(subir(casi)).toEqual({ pesoKg: 80, siguienteKg: 82.5, listo: false });
    expect(subir(tope, { series: 4 })).toMatchObject({ listo: false });
  });

  test("una serie de más, con menos peso o menos repeticiones, no lo impide", () => {
    const tope = [serie(80, 12), serie(80, 12), serie(80, 12)];
    expect(subir([...tope, serie(60, 15)])).toMatchObject({ pesoKg: 80, listo: true });
    expect(subir([...tope, serie(80, 7)])).toMatchObject({ listo: true });
  });

  test("si ya probaste con más peso, manda ese", () => {
    expect(subir([serie(82.5, 6), serie(80, 12), serie(80, 12), serie(80, 12)])).toMatchObject({
      pesoKg: 82.5,
      siguienteKg: 85,
      listo: false,
    });
    expect(subir([serie(80, 12), serie(90, 12), serie(100, 12)])).toMatchObject({ pesoKg: 100, listo: false });
  });

  test("explica qué peso usar y por qué", () => {
    const subida = { pesoKg: 80, siguienteKg: 82.5 };
    expect(describirSubida({ ...subida, listo: true }, { series: 3, repsMax: 12 })).toEqual({
      titulo: "Prueba 82,5 kg",
      detalle: "La última vez llegaste a 12 repeticiones en las 3 series.",
    });
    expect(describirSubida({ ...subida, listo: false }, { series: 1, repsMax: 12 })).toEqual({
      titulo: "Sigue con 80 kg",
      detalle: "Cuando llegues a 12 repeticiones en la serie, sube a 82,5 kg.",
    });
  });

  test("sin un peso del cual partir no hay sugerencia", () => {
    expect(subir([])).toBeNull();
    expect(subir([serie(null, 12), serie(null, 12), serie(null, 12)])).toBeNull();
    expect(subir([serie(80, 12)], { usaPeso: false })).toBeNull();
    expect(subir([serie(999, 12)])).toBeNull(); // no cabe más peso en una serie
  });
});

test("un récord se dice en kilos o, si no usa peso, en repeticiones", () => {
  expect(escribirMedida(102.5, true)).toBe("102,5 kg");
  expect(escribirMedida(15, false)).toBe("15 repeticiones");
  expect(escribirMedida(1, false)).toBe("1 repetición");
});

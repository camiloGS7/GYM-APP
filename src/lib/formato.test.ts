import { expect, test } from "vitest";
import {
  escribirFecha,
  escribirNumero,
  escribirSerie,
  leerNumero,
  partesDelDia,
  plural,
  unirConO,
} from "./formato";

test.each([
  ["102,5", 102.5],
  ["102.5", 102.5],
  ["7,", 7],
  [",5", 0.5],
  ["22,555", 22.56],
  ["", 0],
])('"%s" se lee como %d', (texto, numero) => {
  expect(leerNumero(texto)).toBe(numero);
});

test("escribir y volver a leer un peso no lo cambia", () => {
  for (let kg = 0; kg <= 999; kg += 0.25) expect(leerNumero(escribirNumero(kg))).toBe(kg);
});

test("series con peso y sin peso", () => {
  expect(escribirSerie({ pesoKg: 102.5, repeticiones: 12, rir: null })).toBe("102,5 kg × 12");
  expect(escribirSerie({ pesoKg: null, repeticiones: 8, rir: null })).toBe("8 reps");
});

test("singular, plural y listas", () => {
  expect(plural(1, "serie")).toBe("1 serie");
  expect(plural(3, "serie")).toBe("3 series");
  expect(unirConO(["hoy", "el viernes", "el domingo"])).toBe("hoy, el viernes o el domingo");
});

test("un día se escribe igual en cualquier zona horaria", () => {
  expect(escribirFecha("2027-01-28")).toBe("Jueves 28 de enero");
  expect(partesDelDia("2027-01-27").letra).toBe("Mi");
});

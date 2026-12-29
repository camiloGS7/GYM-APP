import { describe, expect, test } from "vitest";
import { abarcar, alturaEn, escalaDe, fechaCorta, fechasDelEje, lugarEn, masCercano } from "./grafica";

describe("la escala de la izquierda", () => {
  test("usa números redondos y todo cabe", () => {
    expect(escalaDe([80, 100])).toEqual({ piso: 80, techo: 100, marcas: [80, 85, 90, 95, 100] });
    expect(escalaDe([60, 62.5])).toEqual({ piso: 60, techo: 63, marcas: [60, 61, 62, 63] });
    expect(escalaDe([72.4, 73.8])).toEqual({ piso: 72, techo: 74, marcas: [72, 72.5, 73, 73.5, 74] });
    expect(escalaDe([7.5, 999]).marcas).toEqual([0, 500, 1000]);
  });

  test("si no cambia nada, la línea queda en el medio", () => {
    expect(escalaDe([80, 80])).toEqual({ piso: 79, techo: 81, marcas: [79, 80, 81] });
    expect(alturaEn(escalaDe([80]), 80)).toBe(50);
  });

  test("con menos tramos, pasos más grandes", () => {
    expect(escalaDe([80, 100], { tramos: 2 }).marcas).toEqual([80, 90, 100]);
    expect(escalaDe([72.4, 73.8], { tramos: 2 }).marcas).toEqual([72, 73, 74]);
  });
});

test("las repeticiones no se parten", () => {
  expect(escalaDe([12, 13]).marcas).toContain(12.5);
  expect(escalaDe([12, 13], { enteros: true }).marcas).toEqual([12, 13]);
});

describe("el tiempo", () => {
  const enero = abarcar(["2027-01-11", "2027-01-04", "2027-01-24"]);

  test("cada día ocupa lo mismo, entrenes o no", () => {
    expect(lugarEn(enero, "2027-01-04")).toBe(0);
    expect(lugarEn(enero, "2027-01-14")).toBe(50);
    expect(lugarEn(enero, "2027-01-24")).toBe(100);
    expect(lugarEn({ desde: "2027-01-04", hasta: "2027-01-04" }, "2027-01-04")).toBe(50);
  });

  test("en unas semanas se escriben la primera fecha y la última; con más tiempo, los meses", () => {
    expect(fechasDelEje(enero).map(({ texto }) => texto)).toEqual(["4 ene", "24 ene"]);
    const meses = fechasDelEje({ desde: "2026-11-16", hasta: "2027-02-20" });
    expect(meses.map(({ texto }) => texto)).toEqual(["dic", "ene", "feb"]);
    expect(Math.round(meses[0].lugar)).toBe(16);
  });

  test("si son muchos meses, salta algunos", () => {
    const largo = fechasDelEje({ desde: "2026-12-28", hasta: "2028-01-10" });
    expect(largo.map(({ texto }) => texto)).toEqual(["ene", "abr", "jul", "oct"]);
  });

  test("tocar entre dos puntos escoge el más cercano", () => {
    const fechas = ["2027-01-04", "2027-01-14", "2027-01-24"];
    expect([0, 20, 26, 74, 76, 100].map((lugar) => masCercano(enero, fechas, lugar))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  test("la fecha corta", () => {
    expect(fechaCorta("2026-12-28")).toBe("lun 28 dic");
    expect(fechaCorta("2027-01-06")).toBe("mié 6 ene");
  });
});

import { describe, expect, test } from "vitest";
import { ordenar, revisarEjercicio, type DatosEjercicio, type Ejercicio } from "./ejercicios";

function ejercicio(nombre: string, cambios: Partial<Ejercicio> = {}): Ejercicio {
  const datos = { usaPeso: true, saltoKg: 2.5, nota: "", archivado: false, esEjemplo: false, ultimo: null };
  return { id: nombre, nombre, grupo: "cuadriceps", ...datos, ...cambios };
}

describe("antes de guardar un ejercicio", () => {
  const catalogo = [ejercicio("Prensa"), ejercicio("Hack", { archivado: true })];
  const datos: DatosEjercicio = { nombre: "Zancada", grupo: "gluteo", usaPeso: true, saltoKg: 2.5, nota: "" };
  const revisar = (cambios: Partial<DatosEjercicio>, id?: string) => {
    return revisarEjercicio({ ...datos, ...cambios }, catalogo, id)?.mensaje ?? null;
  };

  test("pide nombre y músculo", () => {
    expect(revisar({})).toBeNull();
    expect(revisar({ nombre: "   " })).toBe("Escribe el nombre del ejercicio.");
    expect(revisar({ grupo: null })).toBe("Elige el músculo principal.");
  });

  test("no repite un nombre, aunque cambien las mayúsculas o los espacios", () => {
    expect(revisar({ nombre: " PRENSA " })).toBe("Ya tienes un ejercicio con ese nombre.");
    expect(revisar({ nombre: "hack" })).toMatch(/archivado/);
  });

  test("al editar uno, su propio nombre no cuenta como repetido", () => {
    expect(revisar({ nombre: "prensa" }, "Prensa")).toBeNull();
    expect(revisar({ nombre: "Prensa" }, "Hack")).toBe("Ya tienes un ejercicio con ese nombre.");
  });
});

test("se ordenan por músculo y por nombre; primero, los músculos del día", () => {
  const catalogo = [
    ejercicio("Zancada", { grupo: "gluteo" }),
    ejercicio("Prensa"),
    ejercicio("Press de banca", { grupo: "pecho" }),
    ejercicio("Búlgara"),
  ];
  const nombres = (lista: Ejercicio[]) => lista.map(({ nombre }) => nombre);
  expect(nombres(ordenar(catalogo))).toEqual(["Press de banca", "Búlgara", "Prensa", "Zancada"]);
  expect(nombres(ordenar(catalogo, ["gluteo", "cuadriceps"]))).toEqual(["Búlgara", "Prensa", "Zancada", "Press de banca"]);
});

import { describe, expect, test } from "vitest";
import {
  escribirCampos,
  estaVacia,
  fueraDeRango,
  leerMedidas,
  resumirMedidas,
  ultimaMedida,
  vecesQueMediste,
  type Medicion,
} from "./medidas";

const NADA = { pesoKg: null, cinturaCm: null, pechoCm: null, brazoCm: null, musloCm: null };
const el = (fecha: string, medidas: Partial<Medicion>): Medicion => ({ ...NADA, ...medidas, fecha });

const mediciones = [
  el("2026-12-28", { pesoKg: 72.4, cinturaCm: 83 }),
  el("2027-01-11", { pesoKg: 73.1 }),
  el("2027-01-24", { pesoKg: 73.8, cinturaCm: 81, brazoCm: 36 }),
  el("2027-01-31", { brazoCm: null, musloCm: 57 }),
];

describe("la última vez que mediste algo", () => {
  test("no tiene que ser el último registro, y dice cuánto cambió desde el primero", () => {
    expect(ultimaMedida(mediciones, "pesoKg")).toEqual({
      fecha: "2027-01-24",
      valor: 73.8,
      cambio: { valor: 1.4, desde: "2026-12-28" }, // y no 1.3999999999999915
    });
    expect(ultimaMedida(mediciones, "cinturaCm")).toMatchObject({ valor: 81, cambio: { valor: -2 } });
  });

  test("con una sola vez todavía no hay cambio, y sin ninguna no hay nada", () => {
    expect(ultimaMedida(mediciones, "brazoCm")).toEqual({ fecha: "2027-01-24", valor: 36, cambio: null });
    expect(ultimaMedida(mediciones, "pechoCm")).toBeNull();
  });

  test("la gráfica salta los días en que no la anotaste", () => {
    expect(vecesQueMediste(mediciones, "cinturaCm")).toEqual([
      { fecha: "2026-12-28", valor: 83 },
      { fecha: "2027-01-24", valor: 81 },
    ]);
  });
});

describe("lo que escribes", () => {
  const vacios = { pesoKg: "", cinturaCm: "", pechoCm: "", brazoCm: "", musloCm: "" };

  test("lo que dejas vacío queda sin medir, y vale la coma", () => {
    expect(leerMedidas({ ...vacios, pesoKg: "73,8", musloCm: "  " })).toEqual({ ...NADA, pesoKg: 73.8 });
    expect(estaVacia(leerMedidas(vacios))).toBe(true);
    expect(estaVacia(leerMedidas({ ...vacios, brazoCm: "36" }))).toBe(false);
  });

  test("al corregir un registro, los campos traen lo que tenía", () => {
    const campos = escribirCampos({ ...NADA, pesoKg: 73.8, brazoCm: 36 });
    expect(campos).toEqual({ ...vacios, pesoKg: "73,8", brazoCm: "36" });
    expect(leerMedidas(campos)).toEqual({ ...NADA, pesoKg: 73.8, brazoCm: 36 });
  });

  test("avisa si un número no puede ser", () => {
    expect(fueraDeRango({ ...NADA, pesoKg: 73.8, cinturaCm: 81 })).toBeUndefined();
    expect(fueraDeRango({ ...NADA, pesoKg: 7.38 })).toBe("pesoKg");
    expect(fueraDeRango({ ...NADA, pesoKg: 73.8, cinturaCm: 810 })).toBe("cinturaCm");
    expect(fueraDeRango(leerMedidas({ ...vacios, pesoKg: "abc" }))).toBe("pesoKg"); // no se pierde en silencio
  });
});

test("resume un registro con lo que mediste ese día", () => {
  expect(resumirMedidas({ ...NADA, pesoKg: 73.8, cinturaCm: 81 })).toBe("73,8 kg, cintura 81 cm");
  expect(resumirMedidas({ ...NADA, brazoCm: 36, musloCm: 57.5 })).toBe("Brazo 36 cm, muslo 57,5 cm");
});

import { expect, test } from "vitest";
import {
  escribirCambio,
  escribirCuando,
  escribirDia,
  escribirFecha,
  escribirHora,
  escribirMarca,
  escribirMes,
  escribirNumero,
  escribirReloj,
  escribirSemana,
  escribirSerie,
  escribirMeta,
  leerNumero,
  LETRAS_DE_LA_SEMANA,
  nombreDelDia,
  partesDelDia,
  plural,
  resumirPlan,
  unirConO,
  unirConY,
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
  expect(escribirSerie({ pesoKg: 102.5, repeticiones: 12 })).toBe("102,5 kg × 12");
  expect(escribirSerie({ pesoKg: null, repeticiones: 8 })).toBe("8 reps");
  expect(escribirMarca({ pesoKg: 102.5, repeticiones: 12 })).toBe("102,5 × 12");
  expect(escribirMarca({ pesoKg: null, repeticiones: 1 })).toBe("1 rep");
});

test("cuánto cambió algo, con su signo", () => {
  expect([2.5, 0, -1].map(escribirCambio)).toEqual(["+2,5", "0", "−1"]);
});

test("el reloj del descanso cuenta la fracción como un segundo entero", () => {
  expect([90_000, 89_999, 89_000, 60_000, 9_100, 1, 0].map(escribirReloj)).toEqual([
    "1:30",
    "1:30",
    "1:29",
    "1:00",
    "0:10",
    "0:01",
    "0:00",
  ]);
});

test("la hora se escribe como en Colombia", () => {
  const horas = ["00:15", "07:00", "11:59", "12:00", "13:30", "20:00"].map(escribirHora);
  expect(horas.map((hora) => hora.replaceAll("\u00a0", " "))).toEqual([
    "12:15 a. m.",
    "7:00 a. m.",
    "11:59 a. m.",
    "12:00 p. m.",
    "1:30 p. m.",
    "8:00 p. m.",
  ]);
});

test("singular, plural y listas", () => {
  expect(plural(1, "serie")).toBe("1 serie");
  expect(plural(3, "serie")).toBe("3 series");
  expect(plural(1, "repetición", "repeticiones")).toBe("1 repetición");
  expect(plural(1200, "repetición", "repeticiones")).toBe("1.200 repeticiones");
  expect(unirConO(["hoy", "el viernes", "el domingo"])).toBe("hoy, el viernes o el domingo");
  expect(unirConY(["lunes", "jueves"])).toBe("lunes y jueves");
});

test("un día de la rutina en una línea", () => {
  const objetivos = [
    { series: 4, repsMin: 8, repsMax: 12 },
    { series: 3, repsMin: 10, repsMax: 10 },
  ];
  expect(objetivos.map(escribirMeta)).toEqual(["4 × 8–12", "3 × 10"]);
  expect(resumirPlan(objetivos)).toBe("2 ejercicios, 7 series");
  expect(resumirPlan([])).toBe("Sin ejercicios");
});

test("los días van del 1 al 7, de lunes a domingo", () => {
  expect([1, 3, 6, 7].map(nombreDelDia)).toEqual(["lunes", "miércoles", "sábado", "domingo"]);
  expect(LETRAS_DE_LA_SEMANA.join(" ")).toBe("L M Mi J V S D");
});

test("un día se escribe igual en cualquier zona horaria", () => {
  expect(escribirFecha("2027-01-28")).toBe("jueves 28 de enero");
  expect(escribirFecha("2027-01-28", "2027-12-31")).toBe("jueves 28 de enero");
  expect(escribirFecha("2026-12-31", "2027-01-28")).toBe("jueves 31 de diciembre de 2026");
  expect(escribirDia("2027-01-27")).toBe("miércoles 27");
  expect(escribirMes("2027-01")).toBe("Enero de 2027");
  expect(escribirCuando("2027-01-04", "2027-01-04")).toBe("hoy");
  expect(escribirCuando("2026-12-31", "2027-01-01")).toBe("ayer");
  expect(escribirCuando("2026-12-28", "2027-01-04")).toBe("el 28 de diciembre");
  expect(escribirCuando("2026-12-28", "2027-11-20")).toBe("el 28 de diciembre de 2026");
  expect(escribirSemana("2027-01-18", "2027-01-24")).toBe("18 al 24 de enero");
  expect(escribirSemana("2026-12-28", "2027-01-03")).toBe("28 de diciembre al 3 de enero");
  expect(escribirSemana("2026-12-28", "2027-01-03", "2026-12-29")).toBe("28 de diciembre al 3 de enero");
  expect(escribirSemana("2026-12-28", "2027-01-03", "2028-01-10")).toBe("28 de diciembre al 3 de enero de 2027");
  expect(partesDelDia("2027-01-27").letra).toBe("Mi");
});

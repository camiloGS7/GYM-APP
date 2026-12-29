import { expect, test } from "vitest";
import {
  diaDeLaSemana,
  diaEnBogota,
  diasDelMes,
  domingoDe,
  esFecha,
  instanteEnBogota,
  lunesDe,
  mesDe,
  sumarDias,
  sumarMeses,
} from "./fechas";

test("el día cambia a medianoche en Bogotá, no en UTC", () => {
  // Lunes 2 de marzo, 7:30 p. m. en Bogotá: en UTC ya es martes
  expect(diaEnBogota(new Date("2026-03-03T00:30:00Z"))).toBe("2026-03-02");
  expect(diaEnBogota(new Date("2026-03-03T04:59:59Z"))).toBe("2026-03-02");
  expect(diaEnBogota(new Date("2026-03-03T05:00:00Z"))).toBe("2026-03-03");
});

test("la última noche del año sigue siendo del año viejo", () => {
  expect(diaEnBogota(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12-31");
});

test("las 7 de la mañana en Bogotá son las 7 todo el año", () => {
  const reloj = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota", timeStyle: "short" });
  for (const fecha of diasDelMes("2027-01").concat(diasDelMes("2027-07"), diasDelMes("2030-12"))) {
    const instante = instanteEnBogota(fecha, "07:00");
    expect([diaEnBogota(instante), reloj.format(instante)]).toEqual([fecha, "07:00"]);
  }
});

test("reconoce las fechas que existen", () => {
  expect(["2027-01-28", "2028-02-29"].every(esFecha)).toBe(true);
  const malas = ["2027-02-30", "2027-13-01", "2027-1-28", "2027-01", "28 de enero", "1", "", null, undefined];
  expect(malas.some(esFecha)).toBe(false);
});

test("sumar días cruza meses, años y años bisiestos", () => {
  expect(sumarDias("2026-01-31", 1)).toBe("2026-02-01");
  expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
  expect(sumarDias("2027-01-01", -1)).toBe("2026-12-31");
  expect(sumarDias("2028-02-28", 1)).toBe("2028-02-29");
  expect(sumarDias("2026-12-27", 0)).toBe("2026-12-27");
});

test("la semana va de lunes (1) a domingo (7)", () => {
  expect(diaDeLaSemana("2026-12-21")).toBe(1);
  expect(diaDeLaSemana("2026-12-27")).toBe(7);

  for (const dia of ["2026-12-28", "2026-12-31", "2027-01-03"]) {
    expect(lunesDe(dia)).toBe("2026-12-28");
    expect(domingoDe(dia)).toBe("2027-01-03");
  }
});

test("los meses cruzan el año y no se saltan ninguno", () => {
  expect(mesDe("2027-01-31")).toBe("2027-01");
  expect([-1, 0, 1, 12].map((meses) => sumarMeses("2027-01", meses))).toEqual([
    "2026-12",
    "2027-01",
    "2027-02",
    "2028-01",
  ]);
});

test("los días de un mes, también en febrero de un año bisiesto", () => {
  const enero = diasDelMes("2027-01");
  expect([enero.length, enero[0], enero.at(-1)]).toEqual([31, "2027-01-01", "2027-01-31"]);
  expect(["2027-02", "2028-02", "2027-04"].map((mes) => diasDelMes(mes).length)).toEqual([28, 29, 30]);
});

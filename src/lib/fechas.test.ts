import { expect, test } from "vitest";
import { diaDeLaSemana, diaEnBogota, domingoDe, lunesDe, sumarDias } from "./fechas";

test("el día cambia a medianoche en Bogotá, no en UTC", () => {
  // Lunes 2 de marzo, 7:30 p. m. en Bogotá: en UTC ya es martes
  expect(diaEnBogota(new Date("2026-03-03T00:30:00Z"))).toBe("2026-03-02");
  expect(diaEnBogota(new Date("2026-03-03T04:59:59Z"))).toBe("2026-03-02");
  expect(diaEnBogota(new Date("2026-03-03T05:00:00Z"))).toBe("2026-03-03");
});

test("la última noche del año sigue siendo del año viejo", () => {
  expect(diaEnBogota(new Date("2027-01-01T03:00:00Z"))).toBe("2026-12-31");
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

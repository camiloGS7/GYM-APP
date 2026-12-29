import { describe, expect, test } from "vitest";
import { AGUA_INICIAL, type Toma } from "./agua";
import {
  AVISOS_INICIALES,
  avisoDeEntreno,
  avisoPara,
  horasDeAgua,
  mismosAvisos,
  porAvisar,
  proximaCita,
  type AjustesAvisos,
} from "./avisos";
import { empezar, type EjercicioPlaneado } from "./entrenamiento";
import { instanteEnBogota } from "./fechas";
import type { Hoy } from "./hoy";

// Jueves 28 de enero de 2027, y el viernes 29
const JUEVES = "2027-01-28";
const VIERNES = "2027-01-29";
const a = (hora: string, fecha = JUEVES) => instanteEnBogota(fecha, hora);
const con = (cambio: Partial<AjustesAvisos>) => ({ ...AVISOS_INICIALES, ...cambio });
const tocan = (ajustes: AjustesAvisos, avisadoHasta: Date, ahora: Date) => {
  return porAvisar(ajustes, avisadoHasta, ahora).map(({ tipo }) => tipo);
};

test("hay algo por guardar si cambió cualquiera de los ajustes", () => {
  expect(mismosAvisos(AVISOS_INICIALES, con({}))).toBe(true);
  const cambios = [
    { entreno: false },
    { entrenoHora: "07:01" },
    { agua: false },
    { aguaDesde: "09:30" },
    { aguaHasta: "20:30" },
    { aguaCada: 3 },
  ];
  expect(cambios.filter((cambio) => mismosAvisos(AVISOS_INICIALES, con(cambio)))).toEqual([]);
});

describe("a qué hora", () => {
  test("el agua, desde una hora hasta otra y cada tantas horas", () => {
    expect(horasDeAgua(AVISOS_INICIALES)).toEqual(["09:00", "11:00", "13:00", "15:00", "17:00", "19:00"]);
    expect(horasDeAgua(con({ aguaDesde: "08:30", aguaHasta: "20:30", aguaCada: 6 }))).toEqual([
      "08:30",
      "14:30",
      "20:30",
    ]);
    expect(horasDeAgua(con({ aguaDesde: "22:15", aguaHasta: "23:59", aguaCada: 1 }))).toEqual(["22:15", "23:15"]);
    expect(horasDeAgua(con({ aguaDesde: "10:00", aguaHasta: "10:00" }))).toEqual(["10:00"]);
  });

  test("lo próximo es lo primero que falte, hoy o mañana", () => {
    expect(proximaCita(AVISOS_INICIALES, a("06:00"))).toEqual(a("07:00"));
    expect(proximaCita(AVISOS_INICIALES, a("07:00"))).toEqual(a("09:00"));
    expect(proximaCita(AVISOS_INICIALES, a("19:00"))).toEqual(a("07:00", VIERNES));
    expect(proximaCita(con({ entreno: false }), a("23:59"))).toEqual(a("09:00", VIERNES));
    expect(proximaCita(con({ agua: false }), a("08:00"))).toEqual(a("07:00", VIERNES));
    expect(proximaCita(con({ entreno: false, agua: false }), a("08:00"))).toBeNull();
  });
});

describe("cuáles ya tocan", () => {
  test("cada una, una sola vez", () => {
    expect(tocan(AVISOS_INICIALES, a("06:00"), a("06:59"))).toEqual([]);
    expect(tocan(AVISOS_INICIALES, a("06:00"), a("07:00"))).toEqual(["entreno"]);
    expect(tocan(AVISOS_INICIALES, a("07:00"), a("07:01"))).toEqual([]);
    expect(tocan(con({ entrenoHora: "09:00" }), a("08:00"), a("09:00"))).toEqual(["entreno", "agua"]);
  });

  test("si el servidor estaba apagado, sale con hasta media hora de retraso; después ya no", () => {
    expect(tocan(AVISOS_INICIALES, a("06:00"), a("07:29"))).toEqual(["entreno"]);
    expect(tocan(AVISOS_INICIALES, a("06:00"), a("07:30"))).toEqual([]);
  });

  test("lo de ayer no se envía hoy", () => {
    expect(tocan(con({ entrenoHora: "23:50" }), a("20:00"), a("00:05", VIERNES))).toEqual([]);
  });

  test("lo apagado no toca", () => {
    const apagados = con({ entreno: false, entrenoHora: "09:00", agua: false });
    expect(tocan(apagados, a("06:00"), a("09:00"))).toEqual([]);
  });

  test("el de entrenar sirve hasta medianoche; el de agua, hasta el siguiente", () => {
    const vence = (hora: string) => porAvisar(AVISOS_INICIALES, a("06:00"), a(hora)).map((cita) => cita.vence);
    expect(vence("07:00")).toEqual([a("00:00", VIERNES)]);
    expect(vence("17:00")).toEqual([a("19:00")]);
    expect(vence("19:00")).toEqual([a("20:30")]);
  });
});

describe("qué dice", () => {
  const ejercicio = (nombre: string) => ({ id: nombre, nombre }) as EjercicioPlaneado;
  const toma = (ml: number): Toma => ({ id: `${ml}`, ml, tomadaEn: "2027-01-28T15:00:00.000Z" });
  const plan = { nombre: "Pierna", ejercicios: [ejercicio("Prensa"), ejercicio("Hack")] };
  const dia = (cambio: Partial<Hoy>) => ({ fecha: JUEVES, plan, entrenamiento: null, ...cambio }) as Hoy;
  const entreno = (hoy: Hoy) => avisoPara("entreno", hoy, { tomas: [], ajustes: AGUA_INICIAL });
  const agua = (hoy: Hoy, tomas: Toma[]) => avisoPara("agua", hoy, { tomas, ajustes: AGUA_INICIAL });

  test("qué toca hoy y por dónde empezar", () => {
    expect(entreno(dia({}))).toEqual({ titulo: "Hoy toca Pierna", texto: "2 ejercicios. Empieza con Prensa." });
    expect(avisoDeEntreno(4, "Jueves", ["Prensa"])).toEqual({
      titulo: "Hoy toca entrenar",
      texto: "1 ejercicio. Empieza con Prensa.",
    });
  });

  test("nada en un descanso, ni si ya empezaste", () => {
    expect(entreno(dia({ plan: null }))).toBeNull();
    expect(entreno(dia({ entrenamiento: empezar("Pierna", [], null, null) }))).toBeNull();
  });

  test("cuánta agua llevas, mientras no cumplas la meta de ese día", () => {
    expect(agua(dia({}), [toma(700), toma(350)])?.texto).toBe("Llevas 1.050 de 2.800 ml.");
    expect(agua(dia({}), [])?.texto).toBe("Hoy no has anotado agua. Tu meta es 2.800 ml.");
    expect(agua(dia({ plan: null }), [toma(2099)])?.texto).toBe("Llevas 2.099 de 2.100 ml.");
    expect(agua(dia({ plan: null }), [toma(2100)])).toBeNull();
  });
});

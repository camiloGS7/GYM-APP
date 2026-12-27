import { expect, test } from "vitest";
import { empezar, reducir, type EjercicioPlaneado } from "./entrenamiento";
import { conEntrenamiento, esElMismoDia, type Hoy } from "./hoy";

const prensa: EjercicioPlaneado = {
  id: "prensa",
  nombre: "Prensa",
  series: 2,
  repsMin: 8,
  repsMax: 12,
  usaPeso: true,
  saltoKg: 2.5,
  nota: null,
  anteriores: [],
};

// Miércoles 13, de descanso, con el martes 12 por recuperar
const miercoles: Hoy = {
  usuario: { id: "ana", nombre: "Ana" },
  fecha: "2027-01-13",
  esEjemplo: false,
  racha: 3,
  semana: [
    { fecha: "2027-01-12", estado: "recuperar" },
    { fecha: "2027-01-13", estado: "descanso" },
  ],
  plan: null,
  sinEjercicios: null,
  falta: { fecha: "2027-01-12", nombre: "Pierna", ejercicios: [prensa] },
  manana: null,
  entrenamiento: null,
};

const confirmar = { tipo: "confirmar", serie: { pesoKg: 100, repeticiones: 10, rir: null } } as const;
const sinSeries = empezar("Pierna", [prensa], "2027-01-12");
const conUna = reducir(sinSeries, confirmar);

test("empezar sin confirmar nada no cambia el día", () => {
  expect(conEntrenamiento(miercoles, sinSeries, false)).toBe(miercoles);
});

test("a medias se ve el avance, pero la racha espera", () => {
  const hoy = conEntrenamiento(miercoles, conUna, false);
  expect(hoy.entrenamiento).toMatchObject({ hechas: 1, total: 2, terminado: false });
  expect(hoy.racha).toBe(3);
  expect(hoy.semana).toEqual(miercoles.semana);
});

test("al terminar suma a la racha y marca el día que cumple, no el de hoy", () => {
  const hoy = conEntrenamiento(miercoles, conUna, true);
  expect(hoy.racha).toBe(4);
  expect(hoy.semana.map((dia) => dia.estado)).toEqual(["recuperado", "descanso"]);
});

test("un entrenamiento normal marca el día de hoy como hecho", () => {
  const martes: Hoy = {
    ...miercoles,
    fecha: "2027-01-12",
    semana: [{ fecha: "2027-01-12", estado: "hoy" }],
    plan: { nombre: "Pierna", ejercicios: [prensa] },
    falta: null,
  };
  const normal = reducir(empezar("Pierna", [prensa]), confirmar);
  expect(conEntrenamiento(martes, normal, true).semana[0].estado).toBe("hecho");
});

test("si cambias la rutina a mitad del entrenamiento, hoy sigue siendo lo que empezaste", () => {
  const normal = reducir(empezar("Pierna", [prensa]), confirmar);
  const cambiado: Hoy = { ...miercoles, plan: { nombre: "Brazo", ejercicios: [] }, falta: null };
  expect(conEntrenamiento(cambiado, normal, false)).toMatchObject({ plan: { nombre: "Pierna", ejercicios: [{ id: "prensa" }] }, falta: null });
  // Recuperabas el martes y convertiste el miércoles, que era descanso, en un día de entrenamiento
  expect(conEntrenamiento(cambiado, conUna, false)).toMatchObject({ plan: null, falta: { nombre: "Pierna", fecha: "2027-01-12" } });
});

test("lo que quedó en el navegador solo sirve si es del mismo día y de la misma persona", () => {
  expect(esElMismoDia(miercoles, { ...miercoles, racha: 4 })).toBe(true);
  expect(esElMismoDia(miercoles, { ...miercoles, fecha: "2027-01-14" })).toBe(false);
  expect(esElMismoDia(miercoles, { ...miercoles, usuario: { id: "luz", nombre: "Ana" } })).toBe(false);
});

import { expect, test } from "vitest";
import { empezar, reducir, type Accion, type EjercicioPlaneado } from "./entrenamiento";
import { conEntrenamiento, esElMismoDia, type Hoy } from "./hoy";

const prensa: EjercicioPlaneado = {
  id: "prensa",
  nombre: "Prensa",
  grupo: "cuadriceps",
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
  leidoEn: 0,
  esEjemplo: false,
  racha: 3,
  mejorRacha: 5,
  semana: [
    { fecha: "2027-01-12", estado: "recuperar" },
    { fecha: "2027-01-13", estado: "descanso" },
  ],
  plan: null,
  sinEjercicios: null,
  falta: { fecha: "2027-01-12", nombre: "Pierna", ejercicios: [prensa] },
  manana: null,
  entrenamiento: null,
  alternativas: [],
};

const ahora = "2027-01-13T23:00:00.000Z";
const confirmar: Accion = { tipo: "confirmar", serie: { pesoKg: 100, repeticiones: 10, rir: null }, id: "una", ahora };
const sinSeries = empezar("Pierna", [prensa], "2027-01-12", ahora);
const conUna = reducir(sinSeries, confirmar);
const normal = reducir(empezar("Pierna", [prensa], null, ahora), confirmar);

test("empezar sin confirmar nada no cambia el día", () => {
  expect(conEntrenamiento(miercoles, sinSeries)).toEqual(miercoles);
  expect(conEntrenamiento(miercoles, null)).toEqual(miercoles);
});

test("la primera serie suma a la racha y marca el día que cumple, no el de hoy", () => {
  const hoy = conEntrenamiento(miercoles, conUna);
  expect(hoy.racha).toBe(4);
  expect(hoy.semana.map((dia) => dia.estado)).toEqual(["recuperado", "descanso"]);
  expect(hoy.entrenamiento).toBe(conUna);
});

test("terminar no vuelve a sumar", () => {
  const terminado = reducir(conUna, { tipo: "terminar", ahora });
  expect(conEntrenamiento(miercoles, terminado).racha).toBe(4);
});

test("quitar la única serie deja el día como estaba", () => {
  const sinElla = [{ tipo: "corregir", posicion: 0 }, { tipo: "quitar" }] satisfies Accion[];
  const despues = sinElla.reduce(reducir, conUna);
  expect(conEntrenamiento(miercoles, despues)).toEqual(miercoles);
  expect(conEntrenamiento({ ...miercoles, entrenamiento: conUna }, despues)).toEqual(miercoles); // la base aún no lo sabe
});

test("un entrenamiento normal marca el día de hoy como hecho", () => {
  const martes: Hoy = {
    ...miercoles,
    fecha: "2027-01-12",
    semana: [{ fecha: "2027-01-12", estado: "hoy" }],
    plan: { nombre: "Pierna", ejercicios: [prensa] },
    falta: null,
  };
  expect(conEntrenamiento(martes, normal)).toMatchObject({ racha: 4, semana: [{ estado: "hecho" }] });
});

test("si después conviertes hoy en descanso, sigue hecho pero no suma", () => {
  expect(conEntrenamiento(miercoles, normal)).toMatchObject({ racha: 3, semana: [{ estado: "recuperar" }, { estado: "hecho" }] });
});

test("si cambias la rutina a mitad del entrenamiento, hoy sigue siendo lo que empezaste", () => {
  const cambiado: Hoy = { ...miercoles, plan: { nombre: "Brazo", ejercicios: [] }, falta: null };
  expect(conEntrenamiento(cambiado, normal)).toMatchObject({ plan: { nombre: "Pierna", ejercicios: [{ id: "prensa" }] }, falta: null });
  // Recuperabas el martes y convertiste el miércoles, que era descanso, en un día de entrenamiento
  expect(conEntrenamiento(cambiado, conUna)).toMatchObject({ plan: null, falta: { nombre: "Pierna", fecha: "2027-01-12" } });
});

test("lo que quedó en el navegador solo sirve si es del mismo día y de la misma persona", () => {
  expect(esElMismoDia(miercoles, { ...miercoles, racha: 4 })).toBe(true);
  expect(esElMismoDia(miercoles, { ...miercoles, fecha: "2027-01-14" })).toBe(false);
  expect(esElMismoDia(miercoles, { ...miercoles, usuario: { id: "luz", nombre: "Ana" } })).toBe(false);
});

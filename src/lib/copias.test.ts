import { describe, expect, test } from "vitest";
import { AGUA_INICIAL } from "./agua";
import { AVISOS_INICIALES } from "./avisos";
import { conLoHecho, pasarDeDia, SIN_COPIAS, type Ajustes, type Copias } from "./copias";
import { empezar, type Entrenamiento, type SerieHecha } from "./entrenamiento";
import type { Historial } from "./historial";
import type { Hoy } from "./hoy";
import type { Progreso } from "./progreso";
import type { EnCurso } from "./sincronizar";

const HOY = "2027-01-12"; // martes
const comun = { usuarioId: "ana", hoy: HOY, leidoEn: Date.parse("2027-01-12T22:00:00.000Z"), esEjemplo: false };
const anterior = { fecha: "2027-01-11", cubreFecha: "2027-01-11", nombre: "Superior" };
const historial: Historial = { ...comun, rutinas: [], entrenamientos: [anterior], motivos: [] };
const progreso: Progreso = { ...comun, rutinas: [], entrenamientos: [anterior], ejercicios: [], mediciones: [] };
const ajustes: Ajustes = {
  ...comun,
  semana: [],
  catalogo: [],
  sinRutina: false,
  desde: HOY,
  agua: AGUA_INICIAL,
  avisos: { ajustes: AVISOS_INICIALES, activo: false, clave: "publica" },
};
const copias: Copias = { historial, progreso, ajustes };

describe("al cambiar el día", () => {
  test("las tres pasan a hoy", () => {
    const pasadas = pasarDeDia(copias, "2027-01-13");
    expect(pasadas.historial).toEqual({ ...historial, hoy: "2027-01-13" });
    expect(pasadas.progreso).toEqual({ ...progreso, hoy: "2027-01-13" });
    expect(pasadas.ajustes).toEqual({ ...ajustes, hoy: "2027-01-13" });
  });

  test("si es el mismo, son las mismas", () => {
    expect(pasarDeDia(copias, HOY)).toBe(copias);
    expect(pasarDeDia(SIN_COPIAS, HOY)).toBe(SIN_COPIAS);
  });

  test("no vuelven a un día anterior, aunque el reloj del teléfono lo diga", () => {
    expect(pasarDeDia(copias, "2027-01-11")).toBe(copias);
    const alguna = pasarDeDia({ ...copias, historial: { ...historial, hoy: "2027-01-14" } }, "2027-01-13");
    expect(alguna.historial?.hoy).toBe("2027-01-14");
    expect(alguna.progreso?.hoy).toBe("2027-01-13");
  });
});

describe("lo que entrenaste aquí", () => {
  const hoy = { usuario: { id: "ana", nombre: "Ana" }, fecha: HOY } as Hoy;
  const prensa = { id: "prensa", nombre: "Prensa", grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5 } as const;
  const plan = [{ ...prensa, nota: null, anteriores: [], series: 3, repsMin: 8, repsMax: 12 }];

  // Con una serie hecha a esa hora
  function abierto(confirmadaEn: string | null, usuarioId = "ana"): EnCurso {
    let entrenamiento: Entrenamiento = empezar("Pierna", plan, null, "2027-01-12T22:30:00.000Z");
    if (confirmadaEn) {
      const serie: SerieHecha = { id: "una", pesoKg: 80, repeticiones: 10, rir: null, confirmadaEn };
      entrenamiento = { ...entrenamiento, ejercicios: [{ ...entrenamiento.ejercicios[0], hechas: [serie] }] };
    }
    return { hoy: { ...hoy, usuario: { ...hoy.usuario, id: usuarioId } }, entrenamiento };
  }
  const despues = abierto("2027-01-12T22:45:00.000Z");

  test("entra en el Historial y en Progreso si se leyeron antes", () => {
    const con = conLoHecho(copias, despues);
    const deHoy = { fecha: HOY, cubreFecha: HOY, nombre: "Pierna" };
    expect(con.historial?.entrenamientos).toEqual([anterior, deHoy]);
    expect(con.progreso?.entrenamientos).toEqual([anterior, deHoy]);
    const [{ id, sesiones }] = con.progreso!.ejercicios;
    expect(id).toBe("prensa");
    expect(sesiones).toHaveLength(1);
    expect(sesiones[0]).toMatchObject({ fecha: HOY, series: [{ pesoKg: 80, repeticiones: 10 }] });
    expect(con.ajustes).toBe(ajustes);
  });

  test("no toca lo que se leyó después: la base ya lo tenía, o lo corregiste", () => {
    const leidas = { ...historial, leidoEn: Date.parse("2027-01-12T22:46:00.000Z") };
    const con = conLoHecho({ ...copias, historial: leidas }, despues);
    expect(con.historial).toBe(leidas);
    expect(con.progreso).not.toBe(progreso);
  });

  test("no cambia nada si no hay entrenamiento, si no tiene series, si no hay copias o si es de otra cuenta", () => {
    expect(conLoHecho(copias, null)).toBe(copias);
    expect(conLoHecho(copias, abierto(null))).toBe(copias);
    expect(conLoHecho(SIN_COPIAS, despues)).toEqual(SIN_COPIAS);
    expect(conLoHecho(copias, abierto("2027-01-12T22:45:00.000Z", "beto"))).toEqual(copias);
  });
});

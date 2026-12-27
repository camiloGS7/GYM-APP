import { describe, expect, it } from "vitest";
import { EJERCICIOS_POR_DIA, LARGO_NOMBRE_DIA, SEMANA_VACIA, type Dia } from "../lib/rutina";
import { Borradores, DatosDeEjercicio, Id } from "./validar";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const prensa = { ejercicioId: uuid(1), series: 3, repsMin: 8, repsMax: 12 };

const lunes: Dia = { diaSemana: 1, nombre: "Pierna", esDescanso: false, ejercicios: [prensa] };
const vale = (ahora: unknown) => Borradores.safeParse([{ antes: lunes, ahora }]).success;
const conPrensa = (parte: object) => vale({ ...lunes, ejercicios: [{ ...prensa, ...parte }] });

describe("un día de la rutina", () => {
  it("acepta lo que mandan las pantallas", () => {
    expect(vale(lunes)).toBe(true);
    expect(vale(SEMANA_VACIA[0])).toBe(true);
    expect(conPrensa({ series: 20, repsMin: 1, repsMax: 100 })).toBe(true);
    expect(conPrensa({ repsMin: 5, repsMax: 5 })).toBe(true);
  });

  it("rechaza series y repeticiones imposibles", () => {
    expect(conPrensa({ series: 0 })).toBe(false);
    expect(conPrensa({ series: 21 })).toBe(false);
    expect(conPrensa({ series: 2.5 })).toBe(false);
    expect(conPrensa({ series: "3" })).toBe(false);
    expect(conPrensa({ repsMax: 101 })).toBe(false);
    expect(conPrensa({ repsMin: 13 })).toBe(false); // más que el máximo
  });

  it("rechaza ejercicios repetidos, de más o sin identificador", () => {
    const varios = (cuantos: number) => Array.from({ length: cuantos }, (_, i) => ({ ...prensa, ejercicioId: uuid(i) }));
    expect(vale({ ...lunes, ejercicios: [prensa, prensa] })).toBe(false);
    expect(vale({ ...lunes, ejercicios: varios(EJERCICIOS_POR_DIA) })).toBe(true);
    expect(vale({ ...lunes, ejercicios: varios(EJERCICIOS_POR_DIA + 1) })).toBe(false);
    expect(conPrensa({ ejercicioId: "1" })).toBe(false);
  });

  it("rechaza días que no existen, nombres eternos y datos que no pedimos", () => {
    expect(vale({ ...lunes, diaSemana: 8 })).toBe(false);
    expect(vale({ ...lunes, nombre: "x".repeat(LARGO_NOMBRE_DIA + 1) })).toBe(false);
    expect(vale({ ...lunes, usuarioId: "otra persona" })).toBe(false);
    expect(vale(null)).toBe(false);
  });
});

describe("varios días a la vez", () => {
  const martes = { ...lunes, diaSemana: 2 };

  it("acepta un día con su gemelo", () => {
    const borradores = [lunes, martes].map((dia) => ({ antes: dia, ahora: dia }));
    expect(Borradores.safeParse(borradores).success).toBe(true);
  });

  it("rechaza una lista vacía, el mismo día dos veces o un día que se convierte en otro", () => {
    const borrador = { antes: lunes, ahora: lunes };
    expect(Borradores.safeParse([]).success).toBe(false);
    expect(Borradores.safeParse([borrador, borrador]).success).toBe(false);
    expect(Borradores.safeParse([{ antes: lunes, ahora: martes }]).success).toBe(false);
  });
});

describe("un ejercicio", () => {
  const datos = { nombre: "Prensa", grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, nota: "" };
  const vale = (parte: object) => DatosDeEjercicio.safeParse({ ...datos, ...parte }).success;

  it("limpia los espacios antes de guardar", () => {
    const { nombre, nota } = DatosDeEjercicio.parse({ ...datos, nombre: "  Press   militar ", nota: " Banco en 3\n" });
    expect([nombre, nota]).toEqual(["Press militar", "Banco en 3"]);
  });

  it("rechaza lo que el formulario no deja elegir", () => {
    expect(vale({})).toBe(true);
    expect(vale({ nombre: "   " })).toBe(false);
    expect(vale({ nombre: "x".repeat(61) })).toBe(false);
    expect(vale({ grupo: null })).toBe(false);
    expect(vale({ grupo: "cuello" })).toBe(false);
    expect(vale({ saltoKg: 3 })).toBe(false);
    expect(vale({ nota: "x".repeat(201) })).toBe(false);
    expect(vale({ usuarioId: "otra persona" })).toBe(false);
  });
});

it("un identificador tiene que ser un uuid", () => {
  expect(Id.safeParse(uuid(1)).success).toBe(true);
  expect(Id.safeParse("1 or 1=1").success).toBe(false);
});

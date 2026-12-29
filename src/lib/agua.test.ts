import { expect, test } from "vitest";
import { AGUA_INICIAL, aplicarAgua, comoSeGuarda, metaDeAgua, mismosAjustes, sumarAgua, type Toma } from "./agua";
import { empezar } from "./entrenamiento";

const toma = (id: string, ml: number): Toma => ({ id, ml, tomadaEn: "2027-01-12T15:00:00.000Z" });
const [botella, vaso] = [toma("botella", 700), toma("vaso", 200)];

test("cada toma suma, y deshacer quita la que digas", () => {
  const dos = [botella, vaso].reduce<Toma[]>((tomas, toma) => aplicarAgua(tomas, { tipo: "tomar", toma }), []);
  expect(sumarAgua(dos)).toBe(900);
  expect(aplicarAgua(dos, { tipo: "deshacer", tomaId: "vaso" })).toEqual([botella]);
});

test("hacer dos veces el mismo cambio da lo mismo que hacerlo una", () => {
  expect(aplicarAgua([botella], { tipo: "tomar", toma: botella })).toEqual([botella]);
  expect(aplicarAgua([botella], { tipo: "deshacer", tomaId: "vaso" })).toEqual([botella]);
});

test("los días que entrenas la meta es mayor, también si recuperas una falta en un descanso", () => {
  const plan = { nombre: "Pierna", ejercicios: [] };
  expect(metaDeAgua(AGUA_INICIAL, { plan, entrenamiento: null })).toBe(2800);
  expect(metaDeAgua(AGUA_INICIAL, { plan: null, entrenamiento: null })).toBe(2100);
  expect(metaDeAgua(AGUA_INICIAL, { plan: null, entrenamiento: empezar("Brazo", [], "2027-01-11", null) })).toBe(2800);
});

test("un envase sin nombre se guarda como Envase, y los espacios de más no cuentan como un cambio", () => {
  const con = (nombre: string) => ({ ...AGUA_INICIAL, envases: AGUA_INICIAL.envases.with(0, { nombre, ml: 700 }) });
  expect(comoSeGuarda(con("  ")).envases[0].nombre).toBe("Envase");
  expect(mismosAjustes(AGUA_INICIAL, comoSeGuarda(con(" Owala ")))).toBe(true);
  expect(mismosAjustes(AGUA_INICIAL, con("Termo"))).toBe(false);
  expect(mismosAjustes(AGUA_INICIAL, { ...AGUA_INICIAL, metaDescanso: 2200 })).toBe(false);
  expect(mismosAjustes(AGUA_INICIAL, { ...AGUA_INICIAL, envases: AGUA_INICIAL.envases.slice(1) })).toBe(false);
});

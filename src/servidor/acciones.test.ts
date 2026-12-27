import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Una acción del servidor la puede llamar cualquiera desde fuera de la app. Esta prueba lee el código
// y falla si a una nueva se le olvida empezar por la sesión.

const PARA_TODOS = ["entrar", "salir"]; // las dos se usan sin sesión

const acciones = globSync("src/app/**/acciones.ts").flatMap((archivo) => {
  const codigo = readFileSync(archivo, "utf8");
  return [...codigo.matchAll(/^export async function (\w+)\([^]*?\{\r?\n\s*(.*)/gm)].map(([, nombre, primeraLinea]) => {
    return { nombre, primeraLinea };
  });
});

it("encuentra las acciones", () => {
  expect(acciones.map(({ nombre }) => nombre)).toEqual(expect.arrayContaining([...PARA_TODOS, "guardarRutina"]));
});

it.each(acciones.filter(({ nombre }) => !PARA_TODOS.includes(nombre)))("$nombre exige sesión", ({ primeraLinea }) => {
  expect(primeraLinea).toBe("const usuario = await exigirSesion();");
});

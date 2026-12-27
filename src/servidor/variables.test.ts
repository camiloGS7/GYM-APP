import { afterEach, expect, test, vi } from "vitest";
import { variablesPorPoner } from "./variables";

const BASE = "postgresql://usuario:clave@servidor/base";
const SECRETO = "solo-para-esta-prueba-con-mas-de-32-letras";

afterEach(() => void vi.unstubAllEnvs());

test.each([
  ["las dos bien", BASE, SECRETO, []],
  ["ninguna", undefined, undefined, ["DATABASE_URL", "BETTER_AUTH_SECRET"]],
  ["vacías", "", "", ["DATABASE_URL", "BETTER_AUTH_SECRET"]],
  ["la dirección pegada con comillas", `"${BASE}"`, SECRETO, ["DATABASE_URL"]],
  ["un secreto corto", BASE, "corto", ["BETTER_AUTH_SECRET"]],
])("%s", (_caso, base, secreto, faltan) => {
  vi.stubEnv("DATABASE_URL", base);
  vi.stubEnv("BETTER_AUTH_SECRET", secreto);
  expect(variablesPorPoner()).toEqual(faltan);
});

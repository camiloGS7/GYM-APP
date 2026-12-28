import { expect, test } from "vitest";
import { z } from "zod";
import { nuevoId } from "./id";

test("es un uuid válido y no se repite", () => {
  const ids = Array.from({ length: 200 }, nuevoId);
  expect(ids.every((id) => z.uuidv4().safeParse(id).success)).toBe(true);
  expect(new Set(ids).size).toBe(200);
});

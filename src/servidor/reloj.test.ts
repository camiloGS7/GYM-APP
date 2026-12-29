import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ponerReloj } from "./reloj";

const SIETE = Date.parse("2027-01-28T12:00:00Z"); // las 7:00 a. m. en Bogotá
const HORA = 60 * 60_000;

beforeEach(() => void vi.useFakeTimers({ now: SIETE - HORA }));
afterEach(async () => {
  await ponerReloj(async () => null); // apaga la alarma que quede
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("hace la tarea ya, y otra vez justo a la hora que dijo", async () => {
  const tarea = vi.fn(async (ahora: Date) => new Date(ahora.getTime() + HORA));
  await ponerReloj(tarea);
  expect(tarea).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(HORA - 1);
  expect(tarea).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(tarea.mock.calls.map(([ahora]) => ahora.getTime())).toEqual([SIETE - HORA, SIETE]);
});

test("sin nada pendiente, no se vuelve a despertar", async () => {
  const tarea = vi.fn(async () => null);
  await ponerReloj(tarea);
  expect(vi.getTimerCount()).toBe(0);
});

test("si la tarea falla la repite en un minuto, y si sigue fallando espera cada vez más", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const minutos: number[] = [];
  await ponerReloj(async (ahora) => {
    minutos.push((ahora.getTime() - (SIETE - HORA)) / 60_000);
    if (minutos.length < 7) throw new Error("La base no contestó.");
    return null;
  });
  await vi.advanceTimersByTimeAsync(HORA);
  expect(minutos).toEqual([0, 1, 3, 7, 15, 30, 45]);
  expect(vi.getTimerCount()).toBe(0);
});

test("queda una sola alarma, y vale la última que se puso aunque la anterior termine después", async () => {
  const { promise: respuesta, resolve: contestar } = Promise.withResolvers<Date>();
  const lenta = vi.fn(() => respuesta);
  const nueva = vi.fn(async (ahora: Date) => (ahora.getTime() < SIETE ? new Date(SIETE) : null));
  const primera = ponerReloj(lenta);
  await ponerReloj(nueva);
  contestar(new Date(SIETE - HORA / 2));
  await primera;
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(HORA);
  expect([lenta.mock.calls.length, nueva.mock.calls.length]).toEqual([1, 2]);
});

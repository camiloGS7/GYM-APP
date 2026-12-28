import { describe, expect, test } from "vitest";
import {
  COLA_VACIA,
  crearEnvio,
  encolar,
  faltaGuardar,
  porEnviar,
  reducirCola,
  sinGuardar,
  type AccionCola,
  type Cola,
  type Envio,
} from "./cola";
import { empezar } from "./entrenamiento";
import type { Hoy } from "./hoy";

function envio(id: string, fecha = "2027-01-12"): Envio {
  const serie = { id, pesoKg: 100, repeticiones: 10, rir: null, confirmadaEn: "2027-01-12T23:00:00.000Z" };
  return {
    usuarioId: "ana",
    fecha,
    cubreFecha: fecha,
    nombre: "Pierna",
    iniciadoEn: null,
    ejercicios: [],
    cambio: { tipo: "serie", ejercicioId: "prensa", serie },
  };
}

const [una, dos, tres] = ["una", "dos", "tres"].map((id) => envio(id));
const conDos = [una, dos].reduce(encolar, COLA_VACIA);
const pasar = (cola: Cola, ...acciones: AccionCola[]) => acciones.reduce(reducirCola, cola);
const recibido = (envio: Envio, guardadoEn = 1): AccionCola => ({ tipo: "recibido", envio, guardadoEn });
const sinConexion: AccionCola = { tipo: "fallo", fallo: "conexion" };

test("un envío dice qué día cumples, que al recuperar no es el de hoy", () => {
  const hoy = { usuario: { id: "ana", nombre: "Ana" }, fecha: "2027-01-13" } as Hoy;
  const con = (recupera: string | null) => crearEnvio(hoy, empezar("Pierna", [], recupera, ""), una.cambio);
  expect(con(null)).toMatchObject({ fecha: "2027-01-13", cubreFecha: "2027-01-13" });
  expect(con("2027-01-12")).toMatchObject({ fecha: "2027-01-13", cubreFecha: "2027-01-12" });
});

describe("la cola", () => {
  test("se vacía en orden y recuerda a qué hora se guardó el último", () => {
    expect(conDos).toMatchObject({ envios: [una, dos], enviando: true });
    expect(pasar(conDos, recibido(una, 5))).toMatchObject({ envios: [dos], enviando: true, guardadoEn: 5 });
    expect(pasar(conDos, recibido(una, 5), recibido(dos, 9))).toEqual({ ...COLA_VACIA, guardadoEn: 9 });
  });

  test("si falla no se pierde nada, y se puede reintentar", () => {
    const parada = pasar(conDos, sinConexion);
    expect(parada).toMatchObject({ envios: [una, dos], enviando: false, fallo: "conexion" });
    expect(pasar(parada, { tipo: "reintentar" })).toMatchObject({ envios: [una, dos], enviando: true });
  });

  test("confirmar otra serie después de un fallo también reintenta la anterior, y va primero", () => {
    expect(encolar(pasar(conDos, sinConexion), tres)).toMatchObject({ envios: [una, dos, tres], enviando: true });
  });

  test("sin nada pendiente, reintentar no envía", () => {
    expect(pasar(COLA_VACIA, { tipo: "reintentar" }).enviando).toBe(false);
  });

  test("lo que falta se busca por día", () => {
    const cola = encolar(conDos, envio("de ayer", "2027-01-11"));
    expect(porEnviar(cola, "2027-01-12")).toEqual([una.cambio, dos.cambio]);
  });
});

describe("cerrar la sesión", () => {
  test("espera a que se guarde todo lo que todavía puede llegar", () => {
    expect(faltaGuardar(COLA_VACIA)).toBe(false);
    expect(faltaGuardar(conDos)).toBe(true);
    expect(faltaGuardar(pasar(conDos, recibido(una)))).toBe(true);
    expect(faltaGuardar(pasar(conDos, sinConexion))).toBe(true);
    expect(faltaGuardar(pasar(conDos, recibido(una), recibido(dos)))).toBe(false);
  });

  test("no espera lo que ya no se puede guardar", () => {
    for (const fallo of ["sesion", "rechazo"] as const) {
      expect(faltaGuardar(pasar(conDos, { tipo: "fallo", fallo }))).toBe(false);
    }
  });
});

describe("las series marcadas como sin guardar", () => {
  test("si se guardan rápido no se marca ninguna", () => {
    expect(sinGuardar(conDos).size).toBe(0);
    expect(sinGuardar(pasar(conDos, recibido(una))).size).toBe(0);
  });

  test("se marcan si tarda o si falla, hasta que se guarda la última", () => {
    for (const problema of [{ tipo: "tarda" }, sinConexion] satisfies AccionCola[]) {
      const cola = pasar(conDos, problema);
      expect(sinGuardar(cola)).toEqual(new Set(["una", "dos"]));
      expect(sinGuardar(pasar(cola, recibido(una)))).toEqual(new Set(["dos"]));
      expect(sinGuardar(pasar(cola, recibido(una), recibido(dos))).size).toBe(0);
    }
  });

  test("la siguiente que confirmes empieza limpia", () => {
    const cola = pasar(conDos, sinConexion, recibido(una), recibido(dos));
    expect(sinGuardar(encolar(cola, tres)).size).toBe(0);
  });
});

import { describe, expect, test } from "vitest";
import {
  aguaPorEnviar,
  COLA_VACIA,
  crearEnvio,
  diasPorEnviar,
  empacar,
  encolar,
  faltaGuardar,
  porEnviar,
  reducirCola,
  retomarCola,
  sinGuardar,
  type AccionCola,
  type Cola,
  type Envio,
  type EnvioAgua,
  type EnvioEntrenamiento,
} from "./cola";
import { empezar, reducir, type EjercicioConocido } from "./entrenamiento";
import type { Hoy } from "./hoy";

function envio(id: string, fecha = "2027-01-12"): EnvioEntrenamiento {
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

const vaso = (id: string, fecha = "2027-01-12"): EnvioAgua => {
  const toma = { id, ml: 200, tomadaEn: "2027-01-12T23:00:00.000Z" };
  return { usuarioId: "ana", fecha, agua: { tipo: "tomar", toma } };
};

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

test("un envío lleva el plan de hoy, con lo que cambiaste", () => {
  const conocer = (id: string): EjercicioConocido => {
    return { id, nombre: id, grupo: "cuadriceps", usaPeso: true, saltoKg: 2.5, nota: null, anteriores: [] };
  };
  const prensa = { ...conocer("prensa"), series: 3, repsMin: 8, repsMax: 12 };
  const conHack = reducir(empezar("Pierna", [prensa], null, ""), { tipo: "cambiar", por: conocer("hack") });
  const anotado = reducir(conHack, { tipo: "anotar", hoy: "Ocupada" });
  const hoy = { usuario: { id: "ana", nombre: "Ana" }, fecha: "2027-01-13" } as Hoy;
  const envio = crearEnvio(hoy, anotado, { tipo: "plan", ejercicios: anotado.ejercicios });

  const hack = { ejercicioId: "hack", series: 3, repsMin: 8, repsMax: 12, sustituyeAId: "prensa", nota: "Ocupada" };
  expect(envio.ejercicios).toEqual([hack]);
  // La lista completa se queda aquí, para volver a dibujarla. Al servidor le basta con la corta.
  expect(empacar(envio)).toEqual({ ...envio, cambio: { tipo: "plan" } });
  expect(empacar(una)).toEqual(una);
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

  test("si el servidor no acepta uno, los demás se envían igual y queda dicho", () => {
    const sinLaPrimera = pasar(conDos, { tipo: "rechazado", envio: una });
    expect(sinLaPrimera).toMatchObject({ envios: [dos], enviando: true, huboRechazo: true });
    expect(pasar(sinLaPrimera, recibido(dos))).toMatchObject({ envios: [], enviando: false, huboRechazo: true });
  });

  test("lo que quedó sin enviar la última vez sale enseguida, y marcado", () => {
    expect(retomarCola([una, dos])).toMatchObject({ envios: [una, dos], enviando: true, tarda: true });
    expect(retomarCola([])).toEqual(COLA_VACIA);
  });

  test("sin nada pendiente, reintentar no envía", () => {
    expect(pasar(COLA_VACIA, { tipo: "reintentar" }).enviando).toBe(false);
  });

  test("lo que falta se busca por día", () => {
    const cola = encolar(conDos, envio("de ayer", "2027-01-11"));
    expect(porEnviar(cola, "2027-01-12")).toEqual([una.cambio, dos.cambio]);
  });

  test("lleva también el agua, sin mezclarla con el entrenamiento", () => {
    const cola = [una, vaso("a"), dos, vaso("de ayer", "2027-01-11")].reduce(encolar, COLA_VACIA);
    expect(cola.envios).toHaveLength(4); // salen en el orden en que los tocaste
    expect(porEnviar(cola, "2027-01-12")).toEqual([una.cambio, dos.cambio]);
    expect(aguaPorEnviar(cola, "2027-01-12")).toEqual([vaso("a").agua]);
    expect(porEnviar(cola, "2027-01-11")).toEqual([]);
    expect(diasPorEnviar(cola)).toEqual(["2027-01-12", "2027-01-12"]);
    expect(sinGuardar(pasar(cola, sinConexion))).toEqual(new Set(["una", "dos"]));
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

  test("no espera si la sesión ya se había cerrado: lo que falta queda en este navegador", () => {
    expect(faltaGuardar(pasar(conDos, { tipo: "fallo", fallo: "sesion" }))).toBe(false);
  });

  test("ni lo que el servidor no aceptó", () => {
    expect(faltaGuardar(pasar(conDos, { tipo: "rechazado", envio: una }, recibido(dos)))).toBe(false);
  });
});

describe("las series marcadas como por enviar", () => {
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

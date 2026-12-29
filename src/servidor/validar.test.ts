import { describe, expect, it } from "vitest";
import { AVISOS_INICIALES } from "../lib/avisos";
import { diaEnBogota, sumarDias } from "../lib/fechas";
import { EJERCICIOS_POR_DIA, LARGO_NOMBRE_DIA, SEMANA_VACIA, type Dia } from "../lib/rutina";
import {
  Borradores,
  CambioDelDia,
  DatosDeAvisos,
  DatosDeEjercicio,
  DatosDeSuscripcion,
  DiaPasado,
  EndpointActual,
  Fecha,
  Id,
  MotivoGuardado,
} from "./validar";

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

describe("un cambio del entrenamiento", () => {
  const hora = "2027-01-12T23:00:00.000Z";
  const serie = { id: uuid(9), pesoKg: 102.5, repeticiones: 10, rir: 2, confirmadaEn: hora };
  const envio = {
    usuarioId: "ana",
    fecha: "2026-12-10", // jueves
    cubreFecha: "2026-12-10",
    nombre: "Pierna",
    iniciadoEn: hora,
    ejercicios: [prensa],
    cambio: { tipo: "serie", ejercicioId: prensa.ejercicioId, serie },
  };
  const vale = (parte: object) => CambioDelDia.safeParse({ ...envio, ...parte }).success;
  const conSerie = (parte: object) => vale({ cambio: { ...envio.cambio, serie: { ...serie, ...parte } } });

  it("acepta lo que manda la pantalla", () => {
    expect(vale({})).toBe(true);
    expect(vale({ iniciadoEn: null })).toBe(true);
    expect(vale({ cambio: { tipo: "quitar", serieId: serie.id } })).toBe(true);
    expect(vale({ cambio: { tipo: "terminar", terminadoEn: hora } })).toBe(true);
    expect(vale({ cambio: { tipo: "terminar", terminadoEn: null } })).toBe(true);
    expect(conSerie({ pesoKg: null, rir: null })).toBe(true);
    expect(conSerie({ pesoKg: 999, repeticiones: 100, rir: 4 })).toBe(true);
  });

  it("acepta un ejercicio en lugar de otro, y también lo que manda una app abierta desde antes", () => {
    const ejercicios = (parte: object) => CambioDelDia.safeParse({ ...envio, ejercicios: [{ ...prensa, ...parte }] });
    expect(ejercicios({ sustituyeAId: uuid(2), nota: " Ocupada \n" }).data?.ejercicios).toEqual([
      { ...prensa, sustituyeAId: uuid(2), nota: "Ocupada" },
    ]);
    expect(ejercicios({}).data?.ejercicios).toEqual([{ ...prensa, sustituyeAId: null, nota: null }]);
    expect(ejercicios({ sustituyeAId: prensa.ejercicioId }).success).toBe(false); // a sí mismo
    expect(ejercicios({ sustituyeAId: "1" }).success).toBe(false);
    expect(ejercicios({ nota: "x".repeat(201) }).success).toBe(false);
  });

  it("acepta un cambio de plan y las notas", () => {
    const nota = (parte: object) => {
      const cambio = { tipo: "nota", ejercicioId: prensa.ejercicioId, ...parte };
      return CambioDelDia.safeParse({ ...envio, cambio }).data?.cambio;
    };
    expect(vale({ cambio: { tipo: "plan" } })).toBe(true);
    expect(nota({ siempre: " Asiento en 4 " })).toMatchObject({ siempre: "Asiento en 4" });
    expect(nota({ siempre: "Asiento en 4" })).not.toHaveProperty("hoy"); // la que no cambió no se toca
    expect(nota({ hoy: "  " })).toMatchObject({ hoy: null }); // la borraste
    expect(nota({ hoy: "x".repeat(201) })).toBeUndefined();
    expect(nota({ ejercicioId: uuid(2) })).toBeUndefined();
  });

  it("rechaza series imposibles", () => {
    expect(conSerie({ id: "1" })).toBe(false);
    expect(conSerie({ pesoKg: -1 })).toBe(false);
    expect(conSerie({ pesoKg: 1000 })).toBe(false);
    expect(conSerie({ pesoKg: "100" })).toBe(false);
    expect(conSerie({ repeticiones: 0 })).toBe(false);
    expect(conSerie({ repeticiones: 8.5 })).toBe(false);
    expect(conSerie({ rir: 5 })).toBe(false);
    expect(conSerie({ confirmadaEn: "ayer" })).toBe(false);
  });

  it("rechaza un día que no ha llegado o una falta de otra semana", () => {
    const hoy = diaEnBogota(new Date());
    const manana = sumarDias(hoy, 1);
    expect(vale({ fecha: hoy, cubreFecha: hoy })).toBe(true);
    expect(vale({ fecha: manana, cubreFecha: manana })).toBe(false);
    expect(vale({ cubreFecha: "2026-12-07" })).toBe(true); // el lunes de esa semana
    expect(vale({ cubreFecha: "2026-12-06" })).toBe(false); // el domingo anterior
    expect(vale({ cubreFecha: "2026-12-11" })).toBe(false); // después del día en que entrenas
    expect(vale({ fecha: "2026-02-30" })).toBe(false);
  });

  it("rechaza un ejercicio que no está en el plan y datos que no pedimos", () => {
    expect(vale({ cambio: { ...envio.cambio, ejercicioId: uuid(2) } })).toBe(false);
    expect(vale({ cambio: { tipo: "borrarTodo" } })).toBe(false);
    expect(vale({ cambio: undefined })).toBe(false);
    expect(vale({ nombre: "" })).toBe(false);
    expect(vale({ nombre: "x".repeat(LARGO_NOMBRE_DIA + 1) })).toBe(false);
    expect(vale({ iniciadoEn: "ayer" })).toBe(false);
    expect(vale({ esEjemplo: true })).toBe(false);
    expect(conSerie({ numero: 1 })).toBe(false);
  });
});

it("un identificador tiene que ser un uuid", () => {
  expect(Id.safeParse(uuid(1)).success).toBe(true);
  expect(Id.safeParse("1 or 1=1").success).toBe(false);
});

describe("lo que llega del Historial", () => {
  const ayer = sumarDias(diaEnBogota(new Date()), -1);
  const serie = { pesoKg: 100, repeticiones: 12, rir: null };
  const dia = { id: uuid(9), fecha: ayer, cubreFecha: ayer, ejercicios: [{ ejercicioId: uuid(1), series: [serie] }] };
  const valeDia = (parte: object) => DiaPasado.safeParse({ ...dia, ...parte }).success;
  const conSeries = (series: unknown[]) => valeDia({ ejercicios: [{ ejercicioId: uuid(1), series }] });
  const valeMotivo = (parte: object) => {
    return MotivoGuardado.safeParse({ fecha: ayer, motivo: "viaje", detalle: null, ...parte }).success;
  };

  it("acepta un día con sus series", () => {
    expect(valeDia({})).toBe(true);
    expect(conSeries([{ ...serie, pesoKg: null }, serie])).toBe(true);
  });

  it("rechaza un día vacío, repetido o con series imposibles", () => {
    expect(valeDia({ ejercicios: [] })).toBe(false);
    expect(valeDia({ ejercicios: [dia.ejercicios[0], dia.ejercicios[0]] })).toBe(false);
    expect(conSeries([])).toBe(false);
    expect(conSeries([{ ...serie, repeticiones: 0 }])).toBe(false);
    expect(conSeries(Array.from({ length: 21 }, () => serie))).toBe(false);
    expect(valeDia({ usuarioId: "otra persona" })).toBe(false);
    expect(valeDia({ nombre: "Inventado" })).toBe(false); // qué tocaba lo dice la rutina
  });

  it("rechaza fechas que no existen", () => {
    for (const fecha of ["2027-02-30", "2027-13-01", "28 de enero", "", undefined, ["2027-01-01", "2027-01-02"]]) {
      expect(Fecha.safeParse(fecha).success).toBe(false);
    }
    expect(Fecha.safeParse("2028-02-29").success).toBe(true);
  });

  it("acepta un motivo de la lista, con detalle o sin él, y también borrarlo", () => {
    expect(valeMotivo({})).toBe(true);
    expect(MotivoGuardado.parse({ fecha: ayer, motivo: "otro", detalle: "  Mudanza " }).detalle).toBe("Mudanza");
    expect(MotivoGuardado.parse({ fecha: ayer, motivo: null, detalle: " " }).detalle).toBeNull();
  });

  it("rechaza un motivo inventado, un detalle eterno o un día que no ha llegado", () => {
    expect(valeMotivo({ motivo: "pereza" })).toBe(false);
    expect(valeMotivo({ detalle: "x".repeat(201) })).toBe(false);
    expect(valeMotivo({ fecha: sumarDias(ayer, 2) })).toBe(false);
  });
});

describe("los avisos", () => {
  const vale = (cambio: object) => DatosDeAvisos.safeParse({ ...AVISOS_INICIALES, ...cambio }).success;

  it("acepta horas de verdad y en orden", () => {
    expect(vale({})).toBe(true);
    expect(vale({ aguaDesde: "00:00", aguaHasta: "23:59", aguaCada: 6 })).toBe(true);
    expect(vale({ aguaDesde: "10:00", aguaHasta: "10:00" })).toBe(true);
    expect(vale({ aguaDesde: "20:00", aguaHasta: "09:00" })).toBe(false);
    for (const entrenoHora of ["24:00", "7:00", "07:60", "07:00:00", "", null]) {
      expect(vale({ entrenoHora })).toBe(false);
    }
    for (const aguaCada of [0, 7, 1.5]) expect(vale({ aguaCada })).toBe(false);
  });

  const texto = (bytes: number) => Buffer.alloc(bytes, 7).toString("base64url");
  const dispositivo = {
    endpoint: "https://web.push.apple.com/QHsk-3",
    p256dh: texto(65),
    auth: texto(16),
    origen: "https://gym.example",
  };
  const sirve = (cambio: object) => DatosDeSuscripcion.safeParse({ ...dispositivo, ...cambio }).success;

  it("solo le escribe a los servicios de los navegadores", () => {
    const buenas = [
      "https://web.push.apple.com/QHsk-3",
      "https://fcm.googleapis.com/fcm/send/abc:DEF",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://wns2-bn3p.notify.windows.com/w/?token=abc",
    ];
    for (const endpoint of buenas) expect(sirve({ endpoint })).toBe(true);
    const malas = [
      "http://web.push.apple.com/QHsk-3",
      "https://web.push.apple.com.malo.example/QHsk-3",
      "https://malopush.apple.com/QHsk-3",
      "https://storage.googleapis.com/abc",
      "https://169.254.169.254/latest",
      "https://localhost/abc",
      "no es una dirección",
    ];
    for (const endpoint of malas) expect(sirve({ endpoint })).toBe(false);
    expect(EndpointActual.safeParse({ endpoint: null }).success).toBe(true);
    expect(EndpointActual.safeParse({ endpoint: malas[0] }).success).toBe(false);
  });

  it("rechaza claves de otro tamaño y un origen que no lo es", () => {
    expect(sirve({ p256dh: texto(64) })).toBe(false);
    expect(sirve({ auth: "%%%" })).toBe(false);
    expect(sirve({ origen: "http://localhost:3001" })).toBe(true);
    for (const origen of ["https://gym.example/", "https://gym.example/ajustes", "javascript:alert(1)", "null"]) {
      expect(sirve({ origen })).toBe(false);
    }
  });
});

import { describe, expect, test } from "vitest";
import { AGUA_INICIAL } from "./agua";
import { AVISOS_INICIALES } from "./avisos";
import { SIN_COPIAS, type Ajustes, type Copiada, type Leido } from "./copias";
import { armarHoy, type Cuaderno } from "./cuaderno";
import type { Historial } from "./historial";
import { noSePudo, reducirMemoria, VACIA, type AccionMemoria, type Memoria } from "./memoria";
import type { Progreso } from "./progreso";
import type { Recuerdo } from "./recuerdo";
import type { Borrador } from "./rutina";

const HOY = "2027-01-12"; // martes
const alas = (hora: string, dia = HOY) => Date.parse(`${dia}T${hora}:00-05:00`);

// Los martes toca Prensa. Lo demás, descanso.
function cuadernoDe(usuarioId: string, leidoEn = 100): Cuaderno {
  const dias = [1, 2, 3, 4, 5, 6, 7].map((diaSemana) => {
    const toca = diaSemana === 2;
    return { id: `${diaSemana}`, diaSemana, nombre: toca ? "Pierna" : "", esDescanso: !toca, ejercicios: toca ? 1 : 0 };
  });
  return {
    usuario: { id: usuarioId, nombre: usuarioId },
    hoy: HOY,
    leidoEn,
    esEjemplo: false,
    rutinas: [{ vigenteDesde: "2027-01-11", dias }],
    planes: { 2: [{ ejercicioId: "prensa", series: 2, repsMin: 8, repsMax: 12 }] },
    entrenamientos: [],
    catalogo: [
      {
        id: "prensa",
        nombre: "Prensa",
        grupo: "cuadriceps",
        usaPeso: true,
        saltoKg: 2.5,
        nota: null,
        archivado: false,
        veces: [],
      },
    ],
    entrenamiento: null,
    agua: { tomas: [], ajustes: AGUA_INICIAL },
  };
}

const comun = (usuarioId: string, leidoEn: number) => ({ usuarioId, hoy: HOY, leidoEn, esEjemplo: false });
const historial = (usuarioId = "ana", leidoEn = 100): Historial => {
  return { ...comun(usuarioId, leidoEn), rutinas: [], entrenamientos: [], motivos: [] };
};
const progreso = (usuarioId = "ana", leidoEn = 100): Progreso => {
  return { ...comun(usuarioId, leidoEn), rutinas: [], entrenamientos: [], ejercicios: [], mediciones: [] };
};
const ajustes = (usuarioId = "ana", leidoEn = 100): Ajustes => ({
  ...comun(usuarioId, leidoEn),
  semana: [],
  catalogo: [],
  sinRutina: false,
  desde: HOY,
  agua: AGUA_INICIAL,
  avisos: { ajustes: AVISOS_INICIALES, activo: false, clave: "publica" },
});

const SIN_NADA: Recuerdo = { envios: [], enCurso: null, cuaderno: null, copias: SIN_COPIAS };
const COPIADO: Recuerdo = {
  ...SIN_NADA,
  cuaderno: cuadernoDe("ana"),
  copias: { historial: historial(), progreso: progreso(), ajustes: ajustes() },
};

const hacer = (desde: Memoria, ...acciones: AccionMemoria[]) => acciones.reduce(reducirMemoria, desde);
const entro = (cuenta: string, recuerdo = SIN_NADA, ahora = alas("18:00")): AccionMemoria => {
  return { tipo: "entro", cuenta, recuerdo, ahora };
};
const llego = (pedidaEn: number, leido: Leido): AccionMemoria => ({ tipo: "llego", pedidaEn, ...leido });
const deHoy = (cuaderno: Cuaderno | null, id = "ana"): Leido => {
  return { lectura: "hoy", datos: { usuario: { id, nombre: id }, cuaderno } };
};
const noLlego = (lectura: Copiada | "hoy"): AccionMemoria => ({ tipo: "noLlego", lectura });

const conCopia = hacer(VACIA, entro("ana", COPIADO));

describe("al entrar", () => {
  test("empieza con lo que había copiado", () => {
    expect(conCopia).toMatchObject({ cuenta: "ana", respuesta: "espera", cuaderno: { hoy: HOY } });
    expect(conCopia.copias).toEqual(COPIADO.copias);
  });

  test("al otro día, la copia ya es del día nuevo", () => {
    const manana = hacer(VACIA, entro("ana", COPIADO, alas("07:00", "2027-01-13")));
    expect(manana.cuaderno?.hoy).toBe("2027-01-13");
    expect(manana.copias.historial?.hoy).toBe("2027-01-13");
  });

  test("si es la misma cuenta, no cambia nada", () => {
    expect(hacer(conCopia, entro("ana", SIN_NADA))).toBe(conCopia);
  });

  test("si en otra ventana entró otra cuenta, no queda nada de la anterior", () => {
    const deBeto = hacer(conCopia, { tipo: "guardado", aviso: { ruta: "/", texto: "Listo" } }, entro("beto"));
    expect(deBeto).toEqual({ ...VACIA, cuenta: "beto", recordada: "beto" });
  });

  test("la primera vez en un navegador no hay nada que volver a dibujar", () => {
    expect(hacer(VACIA, entro("ana")).recordada).toBeNull();
  });
});

describe("lo que responde la base", () => {
  test("reemplaza la copia de su pestaña y deja las demás", () => {
    const nuevo = historial("ana", 200);
    const { copias } = hacer(conCopia, llego(1, { lectura: "historial", datos: nuevo }));
    expect(copias).toEqual({ ...COPIADO.copias, historial: nuevo });
  });

  test("no cuenta si se pidió antes que lo que ya hay", () => {
    const [primera, segunda] = [historial("ana", 200), historial("ana", 300)];
    const despues = hacer(conCopia, llego(5, { lectura: "historial", datos: segunda }));
    expect(hacer(despues, llego(4, { lectura: "historial", datos: primera }))).toBe(despues);
    expect(hacer(despues, llego(6, { lectura: "historial", datos: primera })).copias.historial).toBe(primera);
  });

  test("sin rutina, Hoy lo sabe y la copia se va", () => {
    const sinRutina = hacer(conCopia, llego(1, deHoy(null)));
    expect(sinRutina).toMatchObject({ respuesta: "llego", cuaderno: null });
  });

  test("Hoy conserva los vasos que todavía no llegan", () => {
    const toma = { id: "vaso", ml: 200, tomadaEn: new Date(alas("18:01")).toISOString() };
    const conVaso = hacer(conCopia, { tipo: "agua", cambio: { tipo: "tomar", toma } });
    const { cuaderno } = hacer(conVaso, llego(1, deHoy(cuadernoDe("ana", 200))));
    expect(cuaderno?.leidoEn).toBe(200);
    expect(cuaderno?.agua.tomas).toEqual([toma]);
  });
});

describe("al guardar algo", () => {
  test("tu pestaña suelta su copia, y lo que venía en camino ya no cuenta", () => {
    const soltada = hacer(conCopia, { tipo: "soltar", lectura: "ajustes", ahora: 10 });
    expect(soltada.copias).toEqual({ ...COPIADO.copias, ajustes: null });
    expect(hacer(soltada, llego(9, { lectura: "ajustes", datos: ajustes("ana", 200) }))).toBe(soltada);
    expect(hacer(soltada, llego(9, deHoy(cuadernoDe("ana", 200))))).toBe(soltada);
    const nuevos = ajustes("ana", 300);
    expect(hacer(soltada, llego(11, { lectura: "ajustes", datos: nuevos })).copias.ajustes).toBe(nuevos);
  });

  test("Hoy espera el cuaderno nuevo, y solo se quita el borrador que se guardó", () => {
    const dia = { diaSemana: 1, nombre: "Pecho", esDescanso: false, ejercicios: [] };
    const [lunes, martes]: Borrador[] = [1, 2].map((diaSemana) => {
      return { antes: { ...dia, diaSemana }, ahora: { ...dia, diaSemana, nombre: "Espalda" } };
    });
    const editando = hacer(conCopia, { tipo: "editar", borrador: lunes }, { tipo: "editar", borrador: martes });
    const guardado = hacer(editando, { tipo: "guardado", borrador: lunes });
    expect(guardado).toMatchObject({ cuaderno: undefined, guardados: 1, borradores: [martes] });
  });
});

describe("si la base no responde", () => {
  test("el primer fallo se calla, y el segundo se dice", () => {
    const uno = hacer(conCopia, noLlego("progreso"));
    expect(noSePudo(uno, "progreso")).toBe(false);
    const dos = hacer(uno, noLlego("progreso"));
    expect(noSePudo(dos, "progreso")).toBe(true);
    expect(noSePudo(dos, "historial")).toBe(false);
    expect(dos.copias).toBe(conCopia.copias);
  });

  test("cuando vuelve para una pestaña, las demás preguntan enseguida", () => {
    const varios = (["progreso", "historial"] as const).flatMap((lectura) => Array(6).fill(noLlego(lectura)));
    const vuelta = hacer(conCopia, ...varios, llego(1, { lectura: "progreso", datos: progreso("ana", 200) }));
    expect(vuelta.fallos).toEqual({ hoy: 0, historial: 1, progreso: 0, ajustes: 0 });
  });
});

describe("al volver a la app", () => {
  test("el mismo día no cambia nada", () => {
    const vuelta = hacer(conCopia, { tipo: "volvio", ahora: alas("20:00") });
    expect(vuelta.cuaderno).toBe(conCopia.cuaderno);
    expect(vuelta.copias).toBe(conCopia.copias);
  });

  test("otro día, pasan todas las pestañas", () => {
    const { cuaderno, copias } = hacer(conCopia, { tipo: "volvio", ahora: alas("07:00", "2027-01-13") });
    expect([cuaderno?.hoy, copias.historial?.hoy, copias.progreso?.hoy]).toEqual(Array(3).fill("2027-01-13"));
  });

  test("lo que entrenaste ayer queda en el Historial y en Progreso", () => {
    const entrenando = hacer(
      conCopia,
      { tipo: "empezar", hoy: armarHoy(cuadernoDe("ana")), ahora: new Date(alas("18:05")).toISOString() },
      {
        tipo: "confirmar",
        id: "una",
        serie: { pesoKg: 80, repeticiones: 10, rir: null },
        ahora: new Date(alas("18:10")).toISOString(),
      },
    );
    expect(entrenando.enCurso?.entrenamiento.ejercicios[0].hechas).toHaveLength(1);
    expect(entrenando.copias.historial?.entrenamientos).toEqual([]); // mientras esté abierto, lo pone la pantalla
    const { enCurso, copias } = hacer(entrenando, { tipo: "volvio", ahora: alas("07:00", "2027-01-13") });
    expect(enCurso).toBeNull();
    const martes = { fecha: HOY, cubreFecha: HOY, nombre: "Pierna" };
    expect(copias.historial?.entrenamientos).toEqual([martes]);
    expect(copias.progreso?.entrenamientos).toEqual([martes]);
    expect(copias.progreso?.ejercicios.map(({ id }) => id)).toEqual(["prensa"]);
  });
});

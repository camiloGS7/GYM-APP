import { describe, expect, test } from "vitest";
import {
  contarRacha,
  estadoDe,
  faltaPorRecuperar,
  mejorRacha,
  planDe,
  semanaDe,
  type Registro,
  type Rutina,
} from "./asistencia";
import { sumarDias } from "./fechas";

// En febrero de 2026 los lunes caen el 2, el 9, el 16 y el 23.
const DIAS = ["Pierna", "Superior", "Descanso", "Pierna", "Superior", "Brazo", "Descanso"];

// "vacios" son los nombres de los días que todavía no tienen ejercicios.
function rutina(vigenteDesde: string, nombres = DIAS, vacios: string[] = []): Rutina {
  return {
    vigenteDesde,
    dias: nombres.map((nombre, i) => ({
      diaSemana: i + 1,
      nombre,
      esDescanso: nombre === "Descanso",
      ejercicios: vacios.includes(nombre) ? 0 : 5,
    })),
  };
}

// "hechos" son los días de febrero cumplidos el mismo día; "recuperados", los que se hicieron otro.
type Datos = { hechos?: number[]; recuperados?: Record<string, string>; rutinas?: Rutina[] };

const febrero = (dia: number) => `2026-02-${String(dia).padStart(2, "0")}`;

function registro(hoy: string, datos: Datos = {}): Registro {
  const { hechos = [], recuperados = {}, rutinas = [rutina("2026-02-09")] } = datos;
  return {
    hoy,
    rutinas,
    cubiertos: new Map([
      ...hechos.map(febrero).map((dia) => [dia, dia] as const),
      ...Object.entries(recuperados),
    ]),
  };
}

describe("qué toca cada día", () => {
  const rutinas = [
    rutina("2026-02-09"),
    rutina("2026-03-02", ["Brazo", "Superior", "Descanso", "Pierna", "Superior", "Brazo", "Descanso"]),
  ];

  test("cambiar la rutina en marzo no toca febrero", () => {
    expect(planDe(rutinas, "2026-02-23")?.nombre).toBe("Pierna");
    expect(planDe(rutinas, "2026-03-02")?.nombre).toBe("Brazo");
    expect(planDe(rutinas, "2026-03-09")?.nombre).toBe("Brazo");
  });

  test("antes de la primera rutina no tocaba nada", () => {
    expect(planDe(rutinas, "2026-02-08")).toBeUndefined();
    expect(planDe([], "2026-02-09")).toBeUndefined();
  });
});

describe("estado de un día", () => {
  test("hecho, recuperado, por recuperar, perdido, hoy, futuro y descanso", () => {
    // Miércoles 18. La semana pasada: faltó el martes y recuperó el jueves el domingo.
    const datos = registro("2026-02-18", {
      hechos: [9, 13, 14, 17],
      recuperados: { "2026-02-12": "2026-02-15" },
    });
    const estado = (dia: number) => estadoDe(febrero(dia), datos);

    expect(estado(9)).toBe("hecho");
    expect(estado(10)).toBe("perdido");
    expect(estado(12)).toBe("recuperado");
    expect(estado(16)).toBe("recuperar");
    expect(estado(18)).toBe("descanso");
    expect(estado(19)).toBe("futuro");
    expect(estadoDe("2026-02-19", registro("2026-02-19"))).toBe("hoy");
  });

  test("una falta se puede recuperar hasta el domingo", () => {
    expect(estadoDe("2026-02-09", registro("2026-02-15"))).toBe("recuperar");
    expect(estadoDe("2026-02-09", registro("2026-02-16"))).toBe("perdido");
  });

  test("si la rutina empieza a mitad de semana, los días anteriores no son faltas", () => {
    const semana = semanaDe(registro("2026-02-12", { rutinas: [rutina("2026-02-11")] }));
    expect(semana.map(({ estado }) => estado)).toEqual([
      "sin-datos",
      "sin-datos",
      "descanso",
      "hoy",
      "futuro",
      "futuro",
      "descanso",
    ]);
    expect(semana[0].fecha).toBe("2026-02-09");
    expect(semana[6].fecha).toBe("2026-02-15");
  });

  test("lo que entrenaste antes de tu primera rutina se ve, pero no suma a la racha", () => {
    const datos = registro("2026-02-17", { hechos: [3, 5, 16], rutinas: [rutina("2026-02-16")] });
    expect(estadoDe("2026-02-03", datos)).toBe("hecho");
    expect(estadoDe("2026-02-04", datos)).toBe("sin-datos");
    expect([contarRacha(datos), mejorRacha(datos)]).toEqual([1, 1]);
  });
});

describe("racha", () => {
  test("una falta pendiente no la corta; al vencer, sí", () => {
    // Falta el lunes 9 y entrena martes, jueves, viernes y sábado
    const hechos = [10, 12, 13, 14];
    expect(contarRacha(registro("2026-02-15", { hechos }))).toBe(4);
    expect(contarRacha(registro("2026-02-16", { hechos }))).toBe(4);
    // Con la falta en medio, solo cuenta lo que vino después
    expect(contarRacha(registro("2026-02-15", { hechos: [9, 10, 13, 14] }))).toBe(4);
    expect(contarRacha(registro("2026-02-16", { hechos: [9, 10, 13, 14] }))).toBe(2);
  });

  test("un día recuperado suma y el descanso no suma ni corta", () => {
    const datos = { hechos: [9, 10, 13, 14], recuperados: { "2026-02-12": "2026-02-15" } };
    expect(contarRacha(registro("2026-02-15", datos))).toBe(5);
    expect(contarRacha(registro("2026-02-16", datos))).toBe(5);
  });

  test("hoy suma cuando entrenas, pero no resta mientras no lo haces", () => {
    expect(contarRacha(registro("2026-02-10", { hechos: [9] }))).toBe(1);
    expect(contarRacha(registro("2026-02-10", { hechos: [9, 10] }))).toBe(2);
  });

  test("entrenar en un descanso sin deber nada no suma", () => {
    expect(contarRacha(registro("2026-02-11", { hechos: [9, 10, 11] }))).toBe(2);
  });

  test("registrar tarde lo que hiciste la corrige sola", () => {
    const hechos = [9, 10, 13, 14, 16];
    expect(contarRacha(registro("2026-02-17", { hechos }))).toBe(3);
    const recuperados = { "2026-02-12": "2026-02-15" };
    expect(contarRacha(registro("2026-02-17", { hechos, recuperados }))).toBe(6);
  });

  test("convertir en descanso un día que ya hiciste no lo borra", () => {
    const sinSabado = ["Pierna", "Superior", "Descanso", "Pierna", "Superior", "Descanso", "Descanso"];
    const datos = {
      hechos: [9, 10, 12, 13, 14],
      rutinas: [rutina("2026-02-09"), rutina("2026-02-15", sinSabado)],
    };
    expect(contarRacha(registro("2026-02-16", datos))).toBe(5);
  });

  test("cruza el fin de año", () => {
    const rutinas = [rutina("2026-12-14")];
    const cubiertos = new Map<string, string>();
    for (let dia = "2026-12-14"; dia < "2027-01-06"; dia = sumarDias(dia, 1)) {
      if (!planDe(rutinas, dia)?.esDescanso) cubiertos.set(dia, dia);
    }
    expect(contarRacha({ hoy: "2027-01-06", rutinas, cubiertos })).toBe(17);
  });

  test("sin rutina es cero", () => {
    expect(contarRacha(registro("2026-02-10", { rutinas: [] }))).toBe(0);
  });
});

describe("la mejor racha", () => {
  test("es la más larga, aunque ya se haya cortado", () => {
    // Del 9 al 14 son cinco seguidos; falta el 16 y lleva dos desde el 17
    const datos = registro("2026-02-23", { hechos: [9, 10, 12, 13, 14, 17, 19] });
    expect(mejorRacha(datos)).toBe(5);
    expect(contarRacha(registro("2026-02-19", { hechos: [9, 10, 12, 13, 14, 17, 19] }))).toBe(7);
    expect(contarRacha(datos)).toBe(0);
  });

  test("cuando la de ahora es la mejor, son iguales", () => {
    const datos = registro("2026-02-17", { hechos: [10, 12, 13, 14, 16, 17] });
    expect([mejorRacha(datos), contarRacha(datos)]).toEqual([6, 6]);
  });

  test("lo pendiente ni la corta ni suma, y el descanso tampoco", () => {
    const datos = registro("2026-02-15", { hechos: [9, 10, 11, 13, 14] }); // falta el jueves 12, aún recuperable
    expect(mejorRacha(datos)).toBe(4);
  });

  test("sin rutina es cero", () => {
    expect(mejorRacha(registro("2026-02-10", { rutinas: [] }))).toBe(0);
  });
});

describe("qué falta se puede recuperar hoy", () => {
  test("en un descanso, la más antigua de la semana", () => {
    expect(faltaPorRecuperar(registro("2026-02-11", { hechos: [9] }))).toBe("2026-02-10");
    expect(faltaPorRecuperar(registro("2026-02-11"))).toBe("2026-02-09");
    expect(faltaPorRecuperar(registro("2026-02-15", { hechos: [9, 10, 12, 14] }))).toBe("2026-02-13");
  });

  test("en un día de entrenamiento no se ofrece: hoy ya toca algo", () => {
    expect(faltaPorRecuperar(registro("2026-02-12", { hechos: [9] }))).toBeNull();
  });

  test("una por día de descanso: si hoy ya recuperaste, la otra espera", () => {
    const recuperados = { "2026-02-09": "2026-02-11" };
    expect(faltaPorRecuperar(registro("2026-02-11", { recuperados }))).toBeNull();
    expect(faltaPorRecuperar(registro("2026-02-15", { hechos: [12, 13, 14], recuperados }))).toBe(
      "2026-02-10",
    );
  });

  test("las de la semana pasada ya vencieron", () => {
    const hechos = [10, 12, 13, 14, 16, 17];
    expect(faltaPorRecuperar(registro("2026-02-18", { hechos }))).toBeNull();
  });
});

describe("un día que todavía no tiene ejercicios", () => {
  // Brazo, el sábado, está sin armar.
  const rutinas = [rutina("2026-02-09", DIAS, ["Brazo"])];

  test("no se puede faltar a él ni corta la racha", () => {
    const datos = { hechos: [9, 10, 12, 13], rutinas };
    expect(estadoDe("2026-02-14", registro("2026-02-12", datos))).toBe("descanso");
    expect(estadoDe("2026-02-14", registro("2026-02-16", datos))).toBe("descanso");
    expect(contarRacha(registro("2026-02-16", datos))).toBe(4);
  });

  test("como no toca nada, sirve para recuperar una falta", () => {
    expect(faltaPorRecuperar(registro("2026-02-14", { hechos: [9, 10, 12], rutinas }))).toBe("2026-02-13");
  });

  test("cuenta desde la versión en que le pones el primero", () => {
    const armado = [...rutinas, rutina("2026-02-16")];
    const datos = registro("2026-02-22", { hechos: [9, 10, 12, 13, 16, 17, 19, 20], rutinas: armado });
    expect(estadoDe("2026-02-14", datos)).toBe("descanso");
    expect(estadoDe("2026-02-21", datos)).toBe("recuperar");
  });
});

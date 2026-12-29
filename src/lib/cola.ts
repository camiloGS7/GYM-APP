import type { CambioAgua } from "./agua";
import type { Cambio, Entrenamiento } from "./entrenamiento";
import type { Fecha } from "./fechas";
import type { EjercicioDelDia } from "./rutina";

// La cola de lo que falta por llegar a la base. Cada cambio se ve en la pantalla al instante y espera
// aquí hasta que el servidor responde que lo guardó. Se envían de a uno y en orden.

export type Envio = EnvioEntrenamiento | EnvioAgua;

// Un cambio del entrenamiento, con todo lo que hace falta para guardarlo aunque sea el primero del día
export type EnvioEntrenamiento = {
  usuarioId: string; // de quién es
  fecha: Fecha; // el día en que entrenas
  cubreFecha: Fecha; // el día programado que cumples
  nombre: string;
  iniciadoEn: string | null;
  // El plan de hoy, tal como lo ves
  ejercicios: (EjercicioDelDia & { sustituyeAId: string | null; nota: string | null })[];
  cambio: Cambio;
};

export type EnvioAgua = {
  usuarioId: string;
  fecha: Fecha;
  agua: CambioAgua;
};

export type Fallo =
  | "conexion" // no llegó o el servidor no pudo: se vuelve a intentar solo
  | "sesion"; // hay que entrar otra vez

export type Cola = {
  envios: Envio[]; // el primero es el que se está enviando
  enviando: boolean;
  tarda: boolean;
  fallo: Fallo | null; // del último intento
  huboRechazo: boolean; // el servidor no aceptó alguno, y la pantalla puede mostrar algo que no quedó
  guardadoEn: number; // a qué hora del servidor se guardó el último, para comparar con lo que se lee
};

// Lo que va pasando con el envío
export type AccionCola =
  | { tipo: "recibido"; envio: Envio; guardadoEn: number }
  | { tipo: "rechazado"; envio: Envio } // llegó, pero no se puede guardar: repetirlo no sirve
  | { tipo: "fallo"; fallo: Fallo }
  | { tipo: "tarda" }
  | { tipo: "reintentar" };

export const COLA_VACIA: Cola = {
  envios: [],
  enviando: false,
  tarda: false,
  fallo: null,
  huboRechazo: false,
  guardadoEn: 0,
};

// Con lo que quedó sin enviar la última vez. Sale marcado desde el principio: ya habías visto que faltaba.
export function retomarCola(envios: Envio[]): Cola {
  const quedan = envios.length > 0;
  return { ...COLA_VACIA, envios, enviando: quedan, tarda: quedan };
}

export function crearEnvio(
  { usuario, fecha }: { usuario: { id: string }; fecha: Fecha },
  entrenamiento: Entrenamiento,
  cambio: Cambio,
): EnvioEntrenamiento {
  const { nombre, recupera, iniciadoEn, ejercicios } = entrenamiento;
  return {
    usuarioId: usuario.id,
    fecha,
    cubreFecha: recupera ?? fecha,
    nombre,
    iniciadoEn,
    ejercicios: ejercicios.map(({ id, series, repsMin, repsMax, sustituyeA, notaDeHoy }) => {
      return { ejercicioId: id, series, repsMin, repsMax, sustituyeAId: sustituyeA?.id ?? null, nota: notaDeHoy };
    }),
    cambio,
  };
}

// Lo que viaja. Un cambio de plan no lleva su lista, porque ya va en "ejercicios".
export function empacar({ cambio, ...envio }: EnvioEntrenamiento) {
  return { ...envio, cambio: cambio.tipo === "plan" ? { tipo: cambio.tipo } : cambio };
}

// Si el envío anterior había fallado, esto también lo reintenta.
export function encolar(cola: Cola, envio: Envio): Cola {
  return { ...cola, envios: [...cola.envios, envio], enviando: true };
}

export function reducirCola(cola: Cola, accion: AccionCola): Cola {
  switch (accion.tipo) {
    case "recibido":
      return { ...sinEnvio(cola, accion.envio), guardadoEn: accion.guardadoEn };

    // Los que siguen no tienen la culpa: se envían igual.
    case "rechazado":
      return { ...sinEnvio(cola, accion.envio), huboRechazo: true };

    case "fallo":
      return { ...cola, enviando: false, fallo: accion.fallo };

    case "tarda":
      return { ...cola, tarda: true };

    case "reintentar":
      return { ...cola, enviando: cola.envios.length > 0 };
  }
}

function sinEnvio(cola: Cola, atendido: Envio): Cola {
  const envios = cola.envios.filter((envio) => envio !== atendido);
  const quedan = envios.length > 0;
  // Los que quedan siguen marcados hasta que les toque: ya habías visto que faltaban.
  const tarda = quedan && (cola.tarda || cola.fallo !== null);
  return { ...cola, envios, enviando: quedan, tarda, fallo: null };
}

const esDeEntrenamiento = (envio: Envio) => "cambio" in envio;

// Los cambios del entrenamiento de ese día que la base todavía no tiene
export function porEnviar({ envios }: Pick<Cola, "envios">, fecha: Fecha) {
  return envios.filter(esDeEntrenamiento).flatMap((envio) => (envio.fecha === fecha ? [envio.cambio] : []));
}

// Los días que entrenaste y que la base no tiene completos
export function diasPorEnviar({ envios }: Pick<Cola, "envios">) {
  return envios.filter(esDeEntrenamiento).map(({ fecha }) => fecha);
}

export function aguaPorEnviar({ envios }: Pick<Cola, "envios">, fecha: Fecha) {
  return envios.flatMap((envio) => ("agua" in envio && envio.fecha === fecha ? [envio.agua] : []));
}

// Si aquí hay algo de ese día que no estaba en la base cuando se leyó
export function vaAdelante(cola: Cola, fecha: Fecha, leidoEn: number) {
  return leidoEn < cola.guardadoEn || porEnviar(cola, fecha).length > 0;
}

// Si hay cambios que están por llegar a la base. Cerrar la sesión los dejaría esperando hasta que vuelvas a
// entrar. Si ya se cerró, esperan de todas formas.
export function faltaGuardar({ envios, fallo }: Cola) {
  return envios.length > 0 && fallo !== "sesion";
}

// Las series que hay que marcar como "por enviar". Lo normal es que se guarden en menos de un segundo,
// así que solo se marcan si tardan o si algo falló.
export function sinGuardar({ envios, tarda, fallo }: Cola): Set<string> {
  if (!tarda && !fallo) return new Set();
  return new Set(
    envios.filter(esDeEntrenamiento).flatMap(({ cambio }) => (cambio.tipo === "serie" ? [cambio.serie.id] : [])),
  );
}

import "server-only";
import { and, or } from "@prisma/orm-postgres/orm-client";
import {
  AVISO_DE_PRUEBA,
  avisoPara,
  AVISOS_INICIALES,
  porAvisar,
  proximaCita,
  type AjustesAvisos,
  type Suscripcion,
} from "@/lib/avisos";
import { armarHoy } from "@/lib/cuaderno";
import { conEntrenamiento } from "@/lib/hoy";
import { db } from "@/prisma/db";
import { leerCuaderno } from "./cuaderno";
import { enviar, type Mensaje, type Resultado } from "./envio";
import { ponerReloj } from "./reloj";
import { enTurno } from "./turno";
import { variablesPorPoner } from "./variables";

// ---------- A qué hora ----------

export async function leerAjustesDeAvisos(usuarioId: string): Promise<AjustesAvisos> {
  const tuyos = await db.orm.public.AjustesAvisos.where({ usuarioId })
    .select("entreno", "entrenoHora", "agua", "aguaDesde", "aguaHasta", "aguaCada")
    .first();
  if (!tuyos) return AVISOS_INICIALES;
  const sinSegundos = (hora: string) => hora.slice(0, 5); // la base responde "07:00:00"
  return {
    ...tuyos,
    entrenoHora: sinSegundos(tuyos.entrenoHora),
    aguaDesde: sinSegundos(tuyos.aguaDesde),
    aguaHasta: sinSegundos(tuyos.aguaHasta),
  };
}

export async function guardarAjustesDeAvisos(usuarioId: string, ajustes: AjustesAvisos) {
  await enTurno(usuarioId, async (t) => {
    const guardados = await t.AjustesAvisos.where({ usuarioId }).updateAndCount(ajustes);
    if (guardados === 0) await t.AjustesAvisos.create({ ...ajustes, usuarioId });
    // Cuenta desde ahora: si pones una hora que ya pasó, el aviso llega mañana y no en este momento.
    await t.Dispositivo.where((d) => d.sesion.some((sesion) => sesion.userId.eq(usuarioId))).updateAll({
      avisadoHasta: new Date(),
    });
  });
  ponerEnHora();
}

// ---------- En qué dispositivos ----------

// Desde ahora, a este navegador le llegan los avisos de esta cuenta.
export async function activarDispositivo(usuarioId: string, sesionId: string, suscripcion: Suscripcion) {
  await enTurno(usuarioId, async ({ Dispositivo }) => {
    // El mismo navegador pudo quedar anotado con otra dirección, o con otra cuenta que entró antes aquí.
    await Dispositivo.where((d) => or(d.sesionId.eq(sesionId), d.endpoint.eq(suscripcion.endpoint))).deleteAll();
    await Dispositivo.create({ ...suscripcion, sesionId, avisadoHasta: new Date() });
  });
  ponerEnHora();
}

export async function quitarDispositivo(sesionId: string) {
  await db.orm.public.Dispositivo.where({ sesionId }).deleteAll();
  ponerEnHora();
}

export async function estaActivo(sesionId: string) {
  const dispositivo = await db.orm.public.Dispositivo.where({ sesionId }).select("caducoEn").first();
  return dispositivo !== null && dispositivo.caducoEn === null;
}

// ¿Hay que pedirle a este navegador otra dirección? Es así cuando la que guardamos caducó o ya no es la suya.
export async function hayQueRenovar(sesionId: string, endpoint: string | null) {
  const guardado = await db.orm.public.Dispositivo.where({ sesionId }).select("endpoint", "caducoEn").first();
  return guardado !== null && (guardado.caducoEn !== null || guardado.endpoint !== endpoint);
}

export async function enviarPrueba(sesionId: string): Promise<Resultado> {
  const dispositivo = await db.orm.public.Dispositivo.where({ sesionId, caducoEn: null }).first();
  if (!dispositivo) return "caducado";
  const vence = new Date(Date.now() + 5 * 60_000);
  return entregar(dispositivo, { ...AVISO_DE_PRUEBA, tipo: "prueba", vence });
}

// ---------- El envío ----------

// Envía lo que ya toca y deja puesto el reloj para lo siguiente. No hay que esperarla.
export function ponerEnHora() {
  if (variablesPorPoner().length === 0) void ponerReloj(avisar);
}

type Dispositivo = Suscripcion & { sesionId: string; avisadoHasta: Date };

async function avisar(ahora: Date): Promise<Date | null> {
  const dispositivos = await db.orm.public.Dispositivo.where((d) =>
    and(
      d.caducoEn.isNull(),
      d.sesion.some((sesion) => sesion.expiresAt.gt(ahora)),
    ),
  )
    .include("sesion", (sesion) => sesion.select("userId"))
    .all();
  // La sesión nunca es null: cuando se borra una, la base borra también su dispositivo.
  const cuentas = Map.groupBy(dispositivos, ({ sesion }) => sesion!.userId);

  // Cada cuenta por su lado: si una falla, las demás reciben los suyos. Después, el reloj la intenta otra vez.
  const cuentasAvisadas = await Promise.allSettled(Array.from(cuentas, ([id, suyos]) => avisarA(id, suyos, ahora)));
  const proximas = cuentasAvisadas.map((cuenta) => {
    if (cuenta.status === "rejected") throw cuenta.reason;
    return cuenta.value;
  });
  const instantes = proximas.flatMap((proxima) => proxima?.getTime() ?? []);
  return instantes.length > 0 ? new Date(Math.min(...instantes)) : null;
}

async function avisarA(usuarioId: string, dispositivos: Dispositivo[], ahora: Date) {
  const ajustes = await leerAjustesDeAvisos(usuarioId);
  const pendientes = dispositivos
    .map((dispositivo) => ({ dispositivo, citas: porAvisar(ajustes, dispositivo.avisadoHasta, ahora) }))
    .filter(({ citas }) => citas.length > 0);

  if (pendientes.length > 0) {
    const cuaderno = await leerCuaderno({ id: usuarioId, nombre: "" }); // los avisos no te llaman por tu nombre
    const hoy = cuaderno && conEntrenamiento(armarHoy(cuaderno), cuaderno.entrenamiento);
    const envios = pendientes.map(async ({ dispositivo, citas }) => {
      if (!hoy || !(await reservar(dispositivo, ahora))) return;
      await Promise.all(
        citas.map(({ tipo, vence }) => {
          const aviso = avisoPara(tipo, hoy, cuaderno.agua);
          return aviso && entregar(dispositivo, { ...aviso, tipo, vence });
        }),
      );
    });
    await Promise.all(envios);
  }
  return proximaCita(ajustes, ahora);
}

// Lo anota antes de enviarlo, y solo si nadie lo anotó primero. Al publicar una versión hay dos servidores durante
// un momento: así te llega una vez y no dos.
async function reservar({ sesionId, avisadoHasta }: Dispositivo, ahora: Date) {
  const { Dispositivo } = db.orm.public;
  return (await Dispositivo.where({ sesionId, avisadoHasta }).updateAndCount({ avisadoHasta: ahora })) > 0;
}

async function entregar(dispositivo: Dispositivo, mensaje: Mensaje) {
  const resultado = await enviar(dispositivo, mensaje);
  if (resultado === "caducado") {
    // No se borra: así, cuando abras la app en ese navegador, sabe que tiene que pedir otra dirección.
    const { sesionId, endpoint } = dispositivo;
    await db.orm.public.Dispositivo.where({ sesionId, endpoint }).updateAll({ caducoEn: new Date() });
  }
  return resultado;
}

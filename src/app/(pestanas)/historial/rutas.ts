import type { Fecha } from "@/lib/fechas";

// La fecha va después de "?" y no como parte de la ruta: así todos los días comparten una misma pantalla
// precargada, y tocar cualquiera la abre al instante.
export const CALENDARIO = "/historial";
export const DIA = "/historial/dia";
export const REGISTRAR = "/historial/registrar";
export const rutaDelDia = (fecha: Fecha) => `${DIA}?fecha=${fecha}`;
export const rutaParaRegistrar = (fecha: Fecha) => `${REGISTRAR}?fecha=${fecha}`;

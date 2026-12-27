// Un día de calendario, como "2027-01-28": sin hora ni zona. Al ser texto con este orden,
// se compara con < y >. Las cuentas se hacen en UTC, donde todos los días duran 24 horas.
export type Fecha = string;

const EN_BOGOTA = new Intl.DateTimeFormat("en", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// El lunes a las 7:30 p. m. en Bogotá ya es martes en UTC. Aquí sale lunes.
export function diaEnBogota(instante: Date): Fecha {
  const partes = EN_BOGOTA.formatToParts(instante);
  const leer = (tipo: Intl.DateTimeFormatPartTypes) => partes.find(({ type }) => type === tipo)?.value;
  return `${leer("year")}-${leer("month")}-${leer("day")}`;
}

export function sumarDias(fecha: Fecha, dias: number): Fecha {
  const dia = new Date(fecha);
  dia.setUTCDate(dia.getUTCDate() + dias);
  return dia.toISOString().slice(0, 10);
}

// 1 es lunes y 7, domingo, igual que en la base
export function diaDeLaSemana(fecha: Fecha) {
  return new Date(fecha).getUTCDay() || 7;
}

export function lunesDe(fecha: Fecha) {
  return sumarDias(fecha, 1 - diaDeLaSemana(fecha));
}

export function domingoDe(fecha: Fecha) {
  return sumarDias(fecha, 7 - diaDeLaSemana(fecha));
}

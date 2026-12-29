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

// Una hora de Bogotá, como "07:00" o "13:30". También se compara con < y >.
export type Hora = string;

// El instante en que un reloj de Bogotá marca esa hora de ese día. Va 5 horas detrás de UTC todo el año.
export function instanteEnBogota(fecha: Fecha, hora: Hora) {
  return new Date(`${fecha}T${hora}:00-05:00`);
}

// Lo que viene en la dirección lo puede escribir cualquiera. "2027-02-30" tiene la forma, pero no existe.
export function esFecha(texto: string | null | undefined): texto is Fecha {
  const dia = new Date(texto ?? "");
  return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === texto;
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

// Un mes, como "2027-01"
export type Mes = string;

export function mesDe(fecha: Fecha): Mes {
  return fecha.slice(0, 7);
}

export function sumarMeses(mes: Mes, meses: number): Mes {
  const primero = new Date(mes);
  primero.setUTCMonth(primero.getUTCMonth() + meses);
  return mesDe(primero.toISOString());
}

export function diasDelMes(mes: Mes): Fecha[] {
  const dias: Fecha[] = [];
  for (let fecha = `${mes}-01`; mesDe(fecha) === mes; fecha = sumarDias(fecha, 1)) dias.push(fecha);
  return dias;
}

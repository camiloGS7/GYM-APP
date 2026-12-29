// El despertador de los avisos. En vez de mirar la base cada minuto, que nunca la dejaría dormir, hace la tarea y
// no vuelve a despertarse hasta la hora que la propia tarea dijo.

export type Tarea = (ahora: Date) => Promise<Date | null>; // responde cuándo repetirla, o null si no hace falta

const MINUTO = 60_000;

// Hay uno solo en todo el servidor, aunque Next.js cargue este archivo varias veces: por eso va en "globalThis".
type Reloj = { vuelta: number; fallos: number; alarma?: ReturnType<typeof setTimeout> };
const compartido = globalThis as typeof globalThis & { reloj?: Reloj };
const reloj = (compartido.reloj ??= { vuelta: 0, fallos: 0 });

// Hace la tarea ya y pone la alarma para la próxima vez. Hay que llamarlo al arrancar y cada vez que cambie algo que
// pueda mover esa hora.
export async function ponerReloj(tarea: Tarea) {
  const vuelta = ++reloj.vuelta;
  let siguiente: Date | null;
  try {
    siguiente = await tarea(new Date());
    reloj.fallos = 0;
  } catch (error) {
    console.error(error);
    // Si sigue fallando espera cada vez más, hasta 15 minutos: probar cada minuto no dejaría dormir a la base.
    siguiente = new Date(Date.now() + Math.min(2 ** reloj.fallos++, 15) * MINUTO);
  }
  // Si mientras tanto lo pusieron otra vez, esa cuenta es más nueva y es la que vale.
  if (vuelta !== reloj.vuelta) return;
  clearTimeout(reloj.alarma);
  if (siguiente) reloj.alarma = setTimeout(ponerReloj, siguiente.getTime() - Date.now(), tarea);
}

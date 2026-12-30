import { startTransition } from "react";
import type { Copias, Lectura, Leido } from "@/lib/copias";
import type { AccionMemoria, Memoria } from "@/lib/memoria";
import { recordar } from "@/lib/recuerdo";
import { fundir } from "./fundir";

const LIMITE = 10_000;

export type Lector = ReturnType<typeof crearLector>;

// Le pregunta a la base por cada pestaña y pasa a la memoria lo que responde. De ahí lo toman las pantallas.
export function crearLector(
  inicio: Memoria,
  despachar: (accion: AccionMemoria) => void,
  alCerrarse: () => void, // la sesión
) {
  let actual = inicio.cuenta;
  let conAlgo = lasQueTienen(inicio); // de las que ya hay algo que mostrar
  let saliste = false;
  const enCamino = new Map<Lectura, { control: AbortController; pedidaEn: number }>();

  // Dice de quién es la sesión. Si es la que ya estaba, no cambia nada.
  function reconocer(id: string) {
    if (id === actual || saliste) return;
    actual = id;
    const recuerdo = recordar(id);
    conAlgo = lasQueTienen(recuerdo);
    despachar({ tipo: "entro", cuenta: id, recuerdo, ahora: Date.now() });
  }

  // "pedidaEn" es la hora de este navegador en que se pidió, según "performance.now()".
  function llegar(leido: Leido, pedidaEn: number) {
    if (saliste) return;
    // La primera vez hay que dibujar la pantalla entera: así React reparte el trabajo y lo demás no se traba.
    const dibujar = conAlgo.has(leido.lectura) ? fundir : startTransition;
    dibujar(() => {
      // Primero de quién es, para juntar lo que llega con lo que estaba copiado aquí.
      reconocer(leido.lectura === "hoy" ? leido.datos.usuario.id : leido.datos.usuarioId);
      despachar({ tipo: "llego", pedidaEn, ...leido });
    });
    conAlgo.add(leido.lectura);
  }

  // Pide otra vez los datos de una pestaña sin recargarla. De a una: si ya vienen en camino los espera, salvo que se
  // pidieran antes de "desde".
  async function actualizar(lectura: Lectura, desde = 0) {
    const otra = enCamino.get(lectura);
    if (otra && otra.pedidaEn >= desde) return;
    otra?.control.abort();
    const peticion = { control: new AbortController(), pedidaEn: performance.now() };
    enCamino.set(lectura, peticion);
    const limite = setTimeout(() => peticion.control.abort(), LIMITE);
    const respuesta = await pedir(lectura, peticion.control.signal);
    clearTimeout(limite);
    if (enCamino.get(lectura) !== peticion) return; // otra tomó su lugar
    enCamino.delete(lectura);

    if (respuesta === "sinSesion") alCerrarse();
    else if (respuesta) llegar(respuesta, peticion.pedidaEn);
    else despachar({ tipo: "noLlego", lectura });
  }

  // Cerraste la sesión: lo que todavía venga en camino no se vuelve a copiar en este navegador.
  function salir() {
    saliste = true;
  }

  return { reconocer, llegar, actualizar, salir };
}

function lasQueTienen({ cuaderno, copias }: { cuaderno?: unknown; copias: Copias }) {
  const todas = { hoy: cuaderno, ...copias };
  return new Set((Object.keys(todas) as Lectura[]).filter((lectura) => todas[lectura]));
}

// Null si no hubo respuesta
export async function pedir(lectura: Lectura, signal: AbortSignal): Promise<Leido | "sinSesion" | null> {
  try {
    const respuesta = await fetch(`/api/${lectura}`, { redirect: "manual", signal });
    if (respuesta.type === "opaqueredirect") return "sinSesion"; // manda a /entrar
    return respuesta.ok ? { lectura, datos: await respuesta.json() } : null;
  } catch {
    return null;
  }
}

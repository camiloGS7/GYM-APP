import { useEffect } from "react";
import { empacar, type AccionCola, type Cola, type Envio } from "@/lib/cola";
import type { Cuaderno } from "@/lib/cuaderno";

const TARDA = 2_000;
const LIMITE = 15_000;
const REINTENTO = 5_000;

// Envía la cola de a uno: un cambio sale cuando el anterior ya se guardó.
export function useEnvios({ envios, enviando, fallo }: Cola, despachar: (accion: AccionCola) => void) {
  const envio = enviando ? envios[0] : undefined;
  const esperaConexion = fallo === "conexion" && !enviando;

  useEffect(() => {
    if (!envio) return;
    let vigente = true;
    const espera = setTimeout(() => despachar({ tipo: "tarda" }), TARDA);
    guardar(envio).then((resultado) => {
      if (vigente) despachar(resultado);
    });
    return () => {
      vigente = false;
      clearTimeout(espera);
    };
  }, [envio, despachar]);

  // Vuelve a intentarlo cada pocos segundos, y de una vez si regresa la señal o abres la app.
  useEffect(() => {
    if (!esperaConexion) return;
    function reintentar() {
      if (navigator.onLine && !document.hidden) despachar({ tipo: "reintentar" });
    }
    const cada = setInterval(reintentar, REINTENTO);
    window.addEventListener("online", reintentar);
    document.addEventListener("visibilitychange", reintentar);
    return () => {
      clearInterval(cada);
      window.removeEventListener("online", reintentar);
      document.removeEventListener("visibilitychange", reintentar);
    };
  }, [esperaConexion, despachar]);
}

async function guardar(envio: Envio): Promise<AccionCola> {
  const esAgua = "agua" in envio;
  try {
    const respuesta = await fetch(esAgua ? "/api/agua" : "/api/entrenamiento", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(esAgua ? envio : empacar(envio)),
      keepalive: true, // si cierras la app justo después de confirmar, termina de enviarse
      redirect: "manual",
      signal: AbortSignal.timeout(LIMITE),
    });
    if (respuesta.ok) return { tipo: "recibido", envio, guardadoEn: (await respuesta.json()).guardadoEn };
    // Manda a /entrar, o la sesión que hay en este navegador es de otra cuenta
    if (respuesta.type === "opaqueredirect" || respuesta.status === 403) return { tipo: "fallo", fallo: "sesion" };
    if (respuesta.status === 400 || respuesta.status === 409) return { tipo: "rechazado", envio };
  } catch {
    // Sin señal, o pasó el límite
  }
  return { tipo: "fallo", fallo: "conexion" };
}

// Null si no hay señal, si la sesión se cerró o si aún no tienes rutina
export async function pedirCuaderno(): Promise<Cuaderno | null> {
  try {
    const respuesta = await fetch("/api/cuaderno", { redirect: "manual", signal: AbortSignal.timeout(LIMITE) });
    return respuesta.ok ? await respuesta.json() : null;
  } catch {
    return null;
  }
}

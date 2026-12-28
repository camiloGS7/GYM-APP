import { useEffect } from "react";
import type { AccionCola, Cola, Envio } from "@/lib/cola";

const TARDA = 2_000;
const LIMITE = 15_000;
const REINTENTO = 5_000;

// Envía la cola de a uno: un cambio sale cuando el anterior ya se guardó.
export function useEnvios({ envios, enviando, fallo }: Cola, despachar: (accion: AccionCola) => void) {
  const envio = enviando ? envios[0] : undefined;
  const esperaConexion = fallo === "conexion" && !enviando;
  const sePerderian = fallo === "conexion" || fallo === "sesion";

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

  // En el computador, el navegador pregunta antes de cerrar o recargar.
  useEffect(() => {
    if (!sePerderian) return;
    const preguntar = (evento: BeforeUnloadEvent) => evento.preventDefault();
    window.addEventListener("beforeunload", preguntar);
    return () => window.removeEventListener("beforeunload", preguntar);
  }, [sePerderian]);
}

async function guardar(envio: Envio): Promise<AccionCola> {
  try {
    const respuesta = await fetch("/api/entrenamiento", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(envio),
      keepalive: true, // si cierras la app justo después de confirmar, termina de enviarse
      redirect: "manual",
      signal: AbortSignal.timeout(LIMITE),
    });
    if (respuesta.ok) return { tipo: "recibido", envio, guardadoEn: (await respuesta.json()).guardadoEn };
    if (respuesta.type === "opaqueredirect") return { tipo: "fallo", fallo: "sesion" }; // manda a /entrar
    if (respuesta.status === 400 || respuesta.status === 409) return { tipo: "fallo", fallo: "rechazo" };
  } catch {
    // Sin señal, o pasó el límite
  }
  return { tipo: "fallo", fallo: "conexion" };
}

"use client";

import { useEffect, useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow, useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { useAlSalir } from "@/componentes/al-salir";
import { useLecturaDeAqui } from "./llegada";
import { useMemoria } from "./memoria";
import estilos from "./secciones.module.css";
import { useVolver } from "./volver";

type Fallo = { texto: string; recargar?: boolean };

const NO_SE_PUDO = "No se pudo guardar. Inténtalo otra vez en un momento: tus cambios siguen aquí.";
const SIN_CONEXION = { texto: "Se guardará cuando vuelva la conexión. No cierres la app." };
const NECESITA_CONEXION = { texto: "Para guardar esto espera a que vuelva la conexión." };
const VERSION_VIEJA = {
  texto: "La app se actualizó mientras editabas. Recárgala y repite estos cambios para guardarlos.",
  recargar: true,
};

type Resultado = {
  fallo?: string; // por qué no se guardó
  despues?: () => void; // lo que cambia en la pantalla al terminar
  volverA?: string;
};

// Guarda algo en el servidor sin bloquear la pantalla: mientras tanto puedes irte a otra.
export function useGuardar(noSePudo = NO_SE_PUDO) {
  const [pendiente, setPendiente] = useState(false);
  const [, empezar] = useTransition();
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [destino, setDestino] = useState<string | null>(null);
  const guardando = pendiente || destino !== null; // hasta salir de la pantalla
  const router = useRouter();
  const volver = useVolver();
  const esperando = useOffline() && guardando; // sin conexión, Next.js lo envía cuando vuelve
  const { respuesta, despachar } = useMemoria();
  const lectura = useLecturaDeAqui();

  // La espera va antes de la transición y no dentro: ahí, React no cambiaría de pantalla hasta que el
  // servidor contestara, y sin señal quedarías atrapado en esta.
  async function guardar(tarea: () => Promise<Resultado>) {
    if (guardando) return;
    // La app que se abrió sin señal no lo envía después: al volver, la de verdad toma su lugar.
    if (respuesta === "sinRed") return setFallo(NECESITA_CONEXION);
    setPendiente(true);
    setFallo(null);
    const aqui = window.location.href;
    let terminar: () => void;
    try {
      const { fallo, despues, volverA } = await tarea();
      const sigues = window.location.href === aqui; // si te fuiste, no te mueve de donde estás
      terminar = () => {
        router.refresh(); // también si no se guardó: así llega lo que cambió en otro lugar
        despachar({ tipo: "soltar", lectura: lectura === "hoy" ? null : lectura, ahora: performance.now() });
        if (fallo) setFallo({ texto: fallo });
        if (volverA && sigues) setDestino(volverA);
        despues?.();
      };
    } catch (error) {
      terminar = () => {
        unstable_rethrow(error); // la sesión ya no estaba, y Next.js te está llevando a Entrar
        setFallo(unstable_isUnrecognizedActionError(error) ? VERSION_VIEJA : { texto: noSePudo });
      };
    }
    // Con una sola transición, todo aparece a la vez: cuando ya llegaron los datos nuevos. Volver antes
    // mostraría por un instante los viejos.
    empezar(() => {
      setPendiente(false);
      terminar();
    });
  }

  useEffect(() => {
    if (destino) volver(destino);
  }, [destino, volver]);

  useAlSalir(() => {
    setFallo(null);
    setDestino(null);
  });

  return { guardando, esperando, fallo: esperando ? SIN_CONEXION : fallo, guardar };
}

export function MensajeDeFallo({ fallo }: { fallo: Fallo | null }) {
  if (!fallo) return null;
  return (
    <div role="alert" className={estilos.fallo}>
      <p>{fallo.texto}</p>
      {fallo.recargar && (
        <button type="button" className="pulsable" onClick={() => window.location.reload()}>
          Recargar
        </button>
      )}
    </div>
  );
}

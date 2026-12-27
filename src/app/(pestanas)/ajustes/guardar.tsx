"use client";

import { startTransition, useEffect, useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { useAlSalir } from "@/componentes/al-salir";
import estilos from "./ajustes.module.css";
import { useVolver } from "./volver";

type Fallo = { texto: string; recargar?: boolean };

const SIN_CONEXION = { texto: "No se pudo guardar. Revisa tu conexión e inténtalo otra vez: tus cambios siguen aquí." };
const VERSION_VIEJA = {
  texto: "La app se actualizó mientras editabas. Recárgala y repite estos cambios para guardarlos.",
  recargar: true,
};

type Resultado = {
  fallo?: string; // por qué no se guardó
  despues?: () => void; // lo que cambia en la pantalla al terminar
  volverA?: string;
};

// Guarda algo en el servidor sin bloquear la pantalla.
export function useGuardar() {
  const [pendiente, empezar] = useTransition();
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [destino, setDestino] = useState<string | null>(null);
  const guardando = pendiente || destino !== null; // hasta salir de la pantalla
  const volver = useVolver();

  function guardar(tarea: () => Promise<Resultado>) {
    if (guardando) return;
    setFallo(null);
    const aqui = window.location.pathname;
    empezar(async () => {
      try {
        const { fallo, despues, volverA } = await tarea();
        const sigues = window.location.pathname === aqui; // si te fuiste, no te mueve de donde estás
        startTransition(() => {
          if (fallo) setFallo({ texto: fallo });
          if (volverA && sigues) setDestino(volverA);
          despues?.();
        });
      } catch (error) {
        unstable_rethrow(error); // la sesión ya no estaba, y Next.js te está llevando a Entrar
        startTransition(() => setFallo(unstable_isUnrecognizedActionError(error) ? VERSION_VIEJA : SIN_CONEXION));
      }
    });
  }

  // La respuesta trae también los datos nuevos, y "pendiente" termina cuando ya están en pantalla.
  // Volver antes mostraría por un instante los viejos.
  useEffect(() => {
    if (destino && !pendiente) volver(destino);
  }, [destino, pendiente, volver]);

  useAlSalir(() => {
    setFallo(null);
    setDestino(null);
  });

  return { guardando, fallo, guardar };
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

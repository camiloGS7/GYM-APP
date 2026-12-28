import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Hoy } from "@/lib/hoy";
import { useEntrar, useMemoria } from "./memoria";

// Pasa a la memoria lo que llegó de la base. Null: no tienes rutina. Undefined: la base no respondió.
export function useLlegada(hoy: Hoy | null | undefined) {
  const { despachar } = useMemoria();
  const entrar = useEntrar();
  useActualizarAlVolver();

  useEffect(() => {
    if (hoy) entrar(hoy.usuario.id); // primero, para que lo que llega se junte con lo que estaba copiado aquí
    despachar(hoy === undefined ? { tipo: "noLlego" } : { tipo: "llego", hoy });
  }, [entrar, despachar, hoy]);
}

// Vuelve a pedir los datos cuando regresas a la app: pudo cambiar el día, o entrenaste con otro dispositivo.
export function useActualizarAlVolver() {
  const router = useRouter();
  useEffect(() => {
    function alVolver() {
      if (!document.hidden) router.refresh();
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);
}

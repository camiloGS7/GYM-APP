import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Hoy } from "@/lib/hoy";
import { useEntrar, useMemoria } from "./memoria";

// Pasa a la memoria lo que llegó de la base, y lo pide otra vez cuando vuelves a la app: pudo cambiar el
// día, o entrenaste con otro dispositivo. Null: no tienes rutina. Undefined: la base no respondió.
export function useLlegada(hoy: Hoy | null | undefined) {
  const { despachar } = useMemoria();
  const entrar = useEntrar();
  const router = useRouter();

  useEffect(() => {
    if (hoy) entrar(hoy.usuario.id); // primero, para que lo que llega se junte con lo que estaba copiado aquí
    despachar(hoy === undefined ? { tipo: "noLlego" } : { tipo: "llego", hoy });
  }, [entrar, despachar, hoy]);

  useEffect(() => {
    function alVolver() {
      if (!document.hidden) router.refresh();
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);
}

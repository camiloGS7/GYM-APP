import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Hoy } from "@/lib/hoy";
import { useMemoria } from "./memoria";

// Pasa a la memoria lo que llegó de la base, y lo pide otra vez cuando vuelves a la app: pudo cambiar el
// día, o entrenaste con otro dispositivo.
export function useLlegada(hoy: Hoy | null) {
  const { despachar } = useMemoria();
  const router = useRouter();

  useEffect(() => {
    if (hoy) despachar({ tipo: "llego", hoy });
  }, [despachar, hoy]);

  useEffect(() => {
    function alVolver() {
      if (!document.hidden) router.refresh();
    }
    document.addEventListener("visibilitychange", alVolver);
    return () => document.removeEventListener("visibilitychange", alVolver);
  }, [router]);
}

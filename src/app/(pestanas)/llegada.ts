import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Cuaderno } from "@/lib/cuaderno";
import { useEntrar, useMemoria } from "./memoria";

// Pasa a la memoria lo que llegó de la base. Null: no tienes rutina. Undefined: la base no respondió.
export function useLlegada(cuaderno: Cuaderno | null | undefined) {
  const { despachar } = useMemoria();
  const entrar = useEntrar();
  useActualizarAlVolver();

  useEffect(() => {
    if (cuaderno) entrar(cuaderno.usuario.id); // primero, para juntar lo que llega con lo que estaba copiado aquí
    despachar(cuaderno === undefined ? { tipo: "noLlego" } : { tipo: "llego", cuaderno });
  }, [entrar, despachar, cuaderno]);
}

// Cuando termina de guardarse lo que hiciste al entrenar, lo que se leyó antes ya es viejo.
export function useActualizarAlGuardar({ leidoEn }: { leidoEn: number }) {
  const { cola } = useMemoria();
  const router = useRouter();
  const esViejo = cola.envios.length === 0 && leidoEn < cola.guardadoEn;
  useEffect(() => {
    if (esViejo) router.refresh();
  }, [esViejo, router]);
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

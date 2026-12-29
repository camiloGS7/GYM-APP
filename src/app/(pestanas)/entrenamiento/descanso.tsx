"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Accion, Descanso } from "@/lib/entrenamiento";
import { escribirReloj } from "@/lib/formato";
import estilos from "./descanso.module.css";

const PASO = 15; // segundos que quitan o suman los botones

type Props = {
  descanso: Descanso;
  sigue: string; // qué viene después
  quieto: boolean; // hay una hoja abierta: espera a que la cierres para seguir
  despachar: (accion: Accion) => void;
  alSeguir: () => void;
};

// Cuenta hacia atrás entre una serie y otra. Al llegar a cero, sigue solo.
export function RelojDescanso({ descanso: { hasta, total }, sigue, quieto, despachar, alSeguir }: Props) {
  const [ahora, setAhora] = useState(Date.now);
  const falta = Math.max(0, hasta - ahora);
  const termino = falta === 0;
  usePantallaEncendida();

  // Cada vez mira la hora en lugar de ir restando. Con el teléfono bloqueado esto no corre, y al volver está al día.
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 200);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    if (termino && !quieto) alSeguir();
  }, [termino, quieto, alSeguir]);

  const alargar = (segundos: number) => despachar({ tipo: "alargar", ms: segundos * 1000, ahora: Date.now() });

  return (
    <>
      <div className={estilos.titulo}>
        <h3>Descanso</h3>
        <p className="apoyo">de {escribirReloj(total)}</p>
      </div>
      <div className={estilos.reloj}>
        <button type="button" className="pulsable" aria-label={`Quitar ${PASO} segundos`} onClick={() => alargar(-PASO)}>
          −{PASO}
        </button>
        <p role="timer">{escribirReloj(falta)}</p>
        <button type="button" className="pulsable" aria-label={`Sumar ${PASO} segundos`} onClick={() => alargar(PASO)}>
          +{PASO}
        </button>
      </div>
      <div className={estilos.barra} style={{ "--parte": falta / total } as CSSProperties} aria-hidden="true" />
      <p className={`${estilos.sigue} apoyo`}>{sigue}</p>
    </>
  );
}

// El iPhone se bloquea a los 30 segundos de no tocarlo. Mientras descansas, deja la pantalla encendida.
function usePantallaEncendida() {
  useEffect(() => {
    let permiso: WakeLockSentinel | null = null;
    let descansa = true;

    // Al salir de la app el sistema lo quita, así que hay que pedirlo otra vez al volver.
    async function pedir() {
      if (document.hidden) return;
      try {
        permiso = await navigator.wakeLock.request("screen");
        if (!descansa) permiso.release();
      } catch {
        // El navegador no lo tiene o no lo deja, por ejemplo con poca batería. El reloj funciona igual.
      }
    }

    pedir();
    document.addEventListener("visibilitychange", pedir);
    return () => {
      descansa = false;
      document.removeEventListener("visibilitychange", pedir);
      permiso?.release();
    };
  }, []);
}

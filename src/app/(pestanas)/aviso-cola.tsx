"use client";

import Link from "next/link";
import { Icono } from "@/componentes/icono";
import type { Fallo } from "@/lib/cola";
import estilos from "./aviso-cola.module.css";
import { useMemoria } from "./memoria";

const TEXTOS: Record<Fallo, string> = {
  conexion: "Hay cambios sin guardar. No cierres la app.",
  sesion: "Tu sesión se cerró. Anota las series sin guardar antes de entrar otra vez.",
  rechazo: "No se pudo guardar el último cambio. Recarga para ver lo que sí quedó.",
};

// Aparece cuando algo de lo que confirmaste no llegó a la base.
export function AvisoCola() {
  const { cola, despachar } = useMemoria();
  if (!cola.fallo) return null;

  return (
    <div className={estilos.aviso}>
      <Icono nombre="alerta" lado={20} />
      <p role="alert">{TEXTOS[cola.fallo]}</p>
      {cola.fallo === "sesion" ? (
        <Link href="/entrar" className="pulsable">
          Entrar
        </Link>
      ) : cola.fallo === "rechazo" ? (
        <button type="button" className="pulsable" onClick={() => window.location.reload()}>
          Recargar
        </button>
      ) : (
        <button type="button" className="pulsable" onClick={() => despachar({ tipo: "reintentar" })}>
          {cola.enviando ? "Reintentando…" : "Reintentar"}
        </button>
      )}
    </div>
  );
}

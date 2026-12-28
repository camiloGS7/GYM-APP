"use client";

import Link from "next/link";
import { Icono } from "@/componentes/icono";
import estilos from "./aviso-cola.module.css";
import { useMemoria } from "./memoria";

// Aparece cuando algo de lo que confirmaste no llegó a la base.
export function AvisoCola() {
  const { cola, despachar } = useMemoria();
  if (!cola.fallo && !cola.huboRechazo) return null;

  let texto = "Un cambio no se pudo guardar. Recarga para ver lo que sí quedó.";
  let accion = (
    <button type="button" className="pulsable" onClick={() => window.location.reload()}>
      Recargar
    </button>
  );
  if (cola.fallo === "conexion") {
    texto = "Hay cambios por enviar. Se guardan en este dispositivo hasta que haya conexión.";
    accion = (
      <button type="button" className="pulsable" onClick={() => despachar({ tipo: "reintentar" })}>
        {cola.enviando ? "Reintentando…" : "Reintentar"}
      </button>
    );
  }
  if (cola.fallo === "sesion") {
    texto = "Tu sesión se cerró. Entra otra vez y se guardará lo que falta.";
    accion = (
      <Link href="/entrar" className="pulsable">
        Entrar
      </Link>
    );
  }

  return (
    <div className={estilos.aviso}>
      <Icono nombre="alerta" lado={20} />
      <p role="alert">{texto}</p>
      {accion}
    </div>
  );
}

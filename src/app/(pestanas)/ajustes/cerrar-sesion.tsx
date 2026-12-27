"use client";

import { useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { Icono } from "@/componentes/icono";
import { salir } from "./acciones";
import estilos from "./ajustes.module.css";

export function CerrarSesion() {
  const [cerrando, empezar] = useTransition();
  const [fallo, setFallo] = useState(false);

  function cerrar() {
    if (cerrando) return;
    // Al volver atrás, el navegador puede mostrar esta página como la dejaste, con tus datos en la
    // memoria: que la pida otra vez.
    window.onpageshow = () => window.location.reload();
    empezar(async () => {
      try {
        await salir();
        window.location.replace("/entrar"); // carga desde cero, sin nada tuyo en la memoria
      } catch (error) {
        unstable_rethrow(error); // la sesión ya no estaba, y Next.js te está llevando a Entrar
        // Se publicó otra versión de la app con esta pantalla abierta
        if (unstable_isUnrecognizedActionError(error)) window.location.reload();
        else setFallo(true);
      }
    });
  }

  return (
    <section>
      <h2 className={estilos.grupo}>Tu cuenta</h2>
      <div className={estilos.lista}>
        <button type="button" className={`${estilos.fila} pulsable`} onClick={cerrar} aria-disabled={cerrando}>
          <Icono nombre="salir" />
          {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </div>
      {fallo && !cerrando && (
        <p role="alert" className={estilos.error}>
          No se pudo cerrar la sesión. Revisa tu conexión e inténtalo otra vez.
        </p>
      )}
    </section>
  );
}

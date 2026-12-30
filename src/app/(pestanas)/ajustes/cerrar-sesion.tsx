"use client";

import { useState, useTransition } from "react";
import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { useAlSalir } from "@/componentes/al-salir";
import { Icono } from "@/componentes/icono";
import { faltaGuardar } from "@/lib/cola";
import { olvidar } from "@/lib/recuerdo";
import { useLector, useMemoria, useSinConexion } from "../memoria";
import { salir } from "./acciones";
import estilos from "../secciones.module.css";

export function CerrarSesion() {
  const { cuenta, cola } = useMemoria();
  const lector = useLector();
  const sinConexion = useSinConexion();
  const [, empezar] = useTransition();
  const [intento, setIntento] = useState<"espera" | "cerrando" | "fallo" | null>(null);
  const cerrando = intento === "cerrando";

  const impedimento = sinConexion
    ? "Tu sesión no se puede cerrar hasta que vuelva la conexión."
    : faltaGuardar(cola) && "Hay cambios sin guardar. Podrás cerrar la sesión cuando se guarden.";
  const fallo = intento === "fallo" && "No se pudo cerrar la sesión. Inténtalo otra vez en un momento.";
  const aviso = intento && (impedimento || fallo);

  async function cerrar() {
    if (cerrando) return;
    if (impedimento) return setIntento("espera");
    setIntento("cerrando");
    // Al volver atrás, el navegador puede mostrar esta página como la dejaste, con tus datos en la
    // memoria: que la pida otra vez.
    window.onpageshow = () => window.location.reload();
    try {
      await salir();
      lector.salir();
      if (cuenta) olvidar(cuenta);
      window.location.replace("/entrar"); // carga desde cero, sin nada tuyo en la memoria
    } catch (error) {
      // Se publicó otra versión de la app con esta pantalla abierta
      if (unstable_isUnrecognizedActionError(error)) return window.location.reload();
      empezar(() => {
        unstable_rethrow(error); // la sesión ya no estaba, y Next.js te está llevando a Entrar
        setIntento("fallo");
      });
    }
  }

  useAlSalir(() => {
    if (!cerrando) setIntento(null);
  });

  return (
    <section>
      <h2 className={estilos.grupo}>Tu cuenta</h2>
      <div className={estilos.lista}>
        <button type="button" className={`${estilos.fila} pulsable`} onClick={cerrar} aria-disabled={cerrando}>
          <Icono nombre="salir" />
          {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      </div>
      {aviso && (
        <p role="alert" className={estilos.error}>
          {aviso}
        </p>
      )}
    </section>
  );
}

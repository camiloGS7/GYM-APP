"use client";

import { startTransition, useActionState, useEffect, useId, useState, type SubmitEvent } from "react";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { useOffline } from "next/offline";
import { Icono } from "@/componentes/icono";
import { recordarCuenta } from "@/lib/recuerdo";
import { entrar } from "./acciones";
import estilos from "./entrar.module.css";

async function intentar(_anterior: string | null, datos: FormData) {
  try {
    const error = await entrar(datos);
    if (error !== null) return error;
    // Carga la app desde cero, sin nada de quien haya entrado antes en este navegador, y sin dejar
    // esta pantalla en el historial. Mientras tanto, el botón sigue en "Entrando…".
    window.location.replace("/");
    return await new Promise<never>(() => {});
  } catch (error) {
    if (unstable_isUnrecognizedActionError(error)) {
      window.location.reload(); // se publicó otra versión de la app con esta pantalla abierta
      return null;
    }
    return "No se pudo entrar. Espera un momento e inténtalo otra vez.";
  }
}

export function Formulario() {
  const [error, enviar, enviando] = useActionState(intentar, null);
  const [visible, setVisible] = useState(false);
  const esperando = useOffline() && enviando; // Next.js lo envía cuando vuelve la conexión
  const id = useId();

  // Aquí no hay sesión: lo que copió quien entró antes en este navegador no se muestra hasta que vuelva a entrar.
  useEffect(() => recordarCuenta(null), []);

  // React vacía los campos al terminar una acción. Llamándola así se quedan, y puedes corregir la
  // contraseña en vez de escribirla otra vez.
  function alEnviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const datos = new FormData(evento.currentTarget);
    setVisible(false);
    startTransition(() => enviar(datos));
  }

  const campo = { required: true, "aria-invalid": error !== null, "aria-describedby": error ? `${id}-error` : undefined };

  return (
    <form className={estilos.formulario} action={enviar} onSubmit={alEnviar} aria-busy={enviando}>
      <div>
        <label htmlFor={`${id}-correo`}>Correo</label>
        <div className={estilos.caja}>
          <input
            {...campo}
            id={`${id}-correo`}
            name="correo"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-contrasena`}>Contraseña</label>
        <div className={estilos.caja}>
          <input
            {...campo}
            id={`${id}-contrasena`}
            name="contrasena"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          <button type="button" className={`${estilos.ojo} pulsable`} onClick={() => setVisible(!visible)}>
            <Icono nombre={visible ? "ojoTachado" : "ojo"} />
            <span className="oculto">{visible ? "Ocultar" : "Mostrar"} contraseña</span>
          </button>
        </div>
      </div>

      {(error || esperando) && (
        <p
          role="alert"
          id={`${id}-error`}
          className={estilos.error}
          data-anterior={(enviando && !esperando) || undefined}
        >
          {esperando ? "Sin conexión. Entrarás cuando vuelva." : error}
        </p>
      )}

      {/* No se desactiva al enviar: perdería el foco de quien usa teclado o lector de pantalla */}
      <button className={`${estilos.enviar} boton pulsable`} aria-disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

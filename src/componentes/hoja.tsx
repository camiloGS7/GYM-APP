"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useAlSalir } from "./al-salir";
import estilos from "./hoja.module.css";

type Props = {
  abierta: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
};

// AnimatePresence deja la hoja en pantalla hasta que termina su animación de salida.
export function Hoja({ abierta, alCerrar, ...resto }: Props) {
  // Si te vas a otra pantalla con la hoja abierta, se quita sin animarse. Si no, la animación quedaría
  // esperando y al volver verías cómo se cierra.
  const [visita, setVisita] = useState(0);
  useAlSalir(() => {
    if (!abierta) return;
    alCerrar();
    setVisita(visita + 1);
  });

  return (
    <AnimatePresence key={visita}>{abierta && <Dialogo alCerrar={alCerrar} {...resto} />}</AnimatePresence>
  );
}

// Con <dialog>, el navegador bloquea lo de atrás, cierra con Escape
// y al cerrar devuelve el foco al botón que la abrió.
function Dialogo({ alCerrar, titulo, children }: Omit<Props, "abierta">) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const encabezado = useRef<HTMLHeadingElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const elemento = dialogo.current;
    elemento?.showModal();
    encabezado.current?.focus();
    return () => elemento?.close();
  }, []);

  return (
    <motion.dialog
      ref={dialogo}
      className={estilos.velo}
      aria-labelledby={id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(evento) => {
        // El velo es el propio <dialog>; lo que hay dentro son otros elementos.
        if (evento.target === evento.currentTarget) alCerrar();
      }}
      onCancel={(evento) => {
        // Escape cerraría de golpe: así sale con su animación.
        evento.preventDefault();
        alCerrar();
      }}
      onClose={(evento) => {
        if (!evento.currentTarget.open) alCerrar();
      }}
    >
      <motion.div
        className={estilos.hoja}
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
      >
        <h2 ref={encabezado} id={id} tabIndex={-1}>
          {titulo}
        </h2>
        {children}
      </motion.div>
    </motion.dialog>
  );
}

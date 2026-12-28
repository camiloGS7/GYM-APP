"use client";

import { useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { Hoja } from "@/componentes/hoja";
import { Icono } from "@/componentes/icono";
import type { Ejercicio } from "@/lib/ejercicios";
import { nombreDelDia, unirConY } from "@/lib/formato";
import { useMemoria } from "../../../memoria";
import { useParametro } from "../../../parametro";
import { archivarEjercicio } from "../../acciones";
import estilos from "../../../secciones.module.css";
import { useAjustes } from "../../datos";
import { MensajeDeFallo, useGuardar } from "../../../guardar";
import { Volver } from "../../../volver";
import propios from "../ejercicios.module.css";
import { Formulario } from "../formulario";

const CATALOGO = "/ajustes/ejercicios";

export function EditarEjercicio() {
  const id = useParametro("/ajustes/ejercicios/editar", "id");
  const { catalogo } = useAjustes();
  const { despachar } = useMemoria();
  const ejercicio = catalogo.find((otro) => otro.id === id);

  if (!ejercicio) {
    return (
      <section className={estilos.pantalla}>
        <header>
          <Volver a={CATALOGO}>Ejercicios</Volver>
          <h1>Editar ejercicio</h1>
        </header>
        <p className="apoyo">Este ejercicio no está en tu catálogo.</p>
      </section>
    );
  }

  return (
    <Formulario
      key={ejercicio.id} // otro ejercicio, otro formulario
      titulo="Editar ejercicio"
      original={ejercicio}
      volverA={CATALOGO}
      textoVolver="Ejercicios"
      alGuardar={(_, nombre) => {
        despachar({ tipo: "guardado", aviso: { ruta: CATALOGO, texto: `Guardaste ${nombre}.` } });
      }}
    >
      <Archivar ejercicio={ejercicio} />
    </Formulario>
  );
}

function Archivar({ ejercicio: { id, nombre, archivado } }: { ejercicio: Ejercicio }) {
  const { semana } = useAjustes();
  const { despachar } = useMemoria();
  const { guardando, esperando, fallo, guardar } = useGuardar();
  const [confirmando, setConfirmando] = useState(false);
  const dias = semana
    .filter(({ esDescanso, ejercicios }) => !esDescanso && ejercicios.some(({ ejercicioId }) => ejercicioId === id))
    .map(({ diaSemana }) => `el ${nombreDelDia(diaSemana)}`);

  useAlSalir(() => setConfirmando(false));

  function cerrar() {
    if (!guardando || esperando) setConfirmando(false);
  }

  function archivar() {
    guardar(async () => {
      await archivarEjercicio(id);
      const aviso = { ruta: CATALOGO, texto: `${nombre} quedó en Archivados.` };
      return { despues: () => despachar({ tipo: "guardado", aviso }), volverA: CATALOGO };
    });
  }

  if (archivado && !confirmando) return null; // sin desmontarse: todavía le falta volver al catálogo

  return (
    <div>
      <button
        type="button"
        className={`${propios.archivar} pulsable`}
        onClick={() => (dias.length > 0 ? setConfirmando(true) : archivar())}
        aria-disabled={guardando}
      >
        <Icono nombre="archivar" lado={20} />
        Archivar sin perder su historial
      </button>
      {!confirmando && <MensajeDeFallo fallo={fallo} />}
      <Hoja abierta={confirmando} alCerrar={cerrar} titulo={`¿Archivar ${nombre}?`}>
        <p className="apoyo">
          Está en tu rutina {unirConY(dias)}, y saldrá de ahí. Lo que ya hiciste con él se conserva, y puedes
          recuperarlo cuando quieras.
        </p>
        <MensajeDeFallo fallo={fallo} />
        <div className={propios.confirmar}>
          <button type="button" className="boton pulsable" onClick={archivar} aria-disabled={guardando}>
            {guardando ? "Archivando…" : "Archivar"}
          </button>
          <button type="button" className="boton secundario pulsable" onClick={cerrar}>
            {esperando ? "Cerrar" : "Cancelar"}
          </button>
        </div>
      </Hoja>
    </div>
  );
}

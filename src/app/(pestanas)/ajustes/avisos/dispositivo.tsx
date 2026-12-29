"use client";

import { useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { Icono } from "@/componentes/icono";
import { NOMBRE } from "@/lib/marca";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { cancelar, suscribir, usePermiso } from "../../navegador-avisos";
import secciones from "../../secciones.module.css";
import { activarAvisos, apagarAvisos, probarAvisos } from "../acciones";
import estilos from "./avisos.module.css";

const COMO_SE_ARREGLA = {
  bloqueado:
    `Este dispositivo tiene bloqueados los avisos de ${NOMBRE}. En el iPhone se permiten en Ajustes, Notificaciones, ` +
    `${NOMBRE}. En un navegador, con el icono que está junto a la dirección.`,
  "sin instalar":
    "En el iPhone solo llegan a la app instalada. En Safari toca Compartir y luego Agregar a Inicio, abre la app " +
    "desde su icono y actívalos aquí.",
  "sin soporte": "Este navegador no puede recibir avisos. Actualízalo o prueba con otro.",
};

// El permiso se da en cada teléfono o computador por separado. Las horas son las mismas en todos.
export function Dispositivo({ activo, clave }: { activo: boolean; clave: string }) {
  const permiso = usePermiso();
  const { guardando, fallo, guardar } = useGuardar("No se pudo. Inténtalo otra vez en un momento.");
  const [enviado, setEnviado] = useState(false);
  useAlSalir(() => setEnviado(false));

  function activar() {
    guardar(async () => {
      // Tiene que ser lo primero: el iPhone solo pregunta si es justo al tocar el botón.
      if ((await Notification.requestPermission()) === "granted") await activarAvisos(await suscribir(clave));
      return {};
    });
  }

  function probar() {
    setEnviado(false);
    guardar(async () => {
      let resultado = await probarAvisos();
      if (resultado === "caducado") {
        await activarAvisos(await suscribir(clave));
        resultado = await probarAvisos();
      }
      if (resultado !== "enviado") return { fallo: "El aviso no salió. Inténtalo otra vez en un momento." };
      return { despues: () => setEnviado(true) };
    });
  }

  function apagar() {
    setEnviado(false);
    guardar(async () => {
      await apagarAvisos();
      await cancelar().catch(() => {}); // da igual: sin su dirección, el servidor ya no puede escribirle
      return {};
    });
  }

  let contenido;
  if (permiso !== null && permiso in COMO_SE_ARREGLA) {
    contenido = <p className="apoyo">{COMO_SE_ARREGLA[permiso as keyof typeof COMO_SE_ARREGLA]}</p>;
  } else if (activo && permiso !== "por pedir") {
    contenido = (
      <>
        <p role="status" className={`${secciones.aviso} apoyo`} data-guardado>
          <Icono nombre="chulo" lado={20} grosor={3} />
          {enviado
            ? "Enviado. Si no sale en unos segundos, búscalo en el centro de notificaciones."
            : "Activados."}
        </p>
        <div className={secciones.lista}>
          <button type="button" className={`${secciones.fila} pulsable`} onClick={probar} aria-disabled={guardando}>
            <Icono nombre="campana" />
            Enviar uno de prueba
          </button>
          <button type="button" className={`${secciones.fila} pulsable`} onClick={apagar} aria-disabled={guardando}>
            <Icono nombre="equis" />
            Dejar de recibirlos
          </button>
        </div>
      </>
    );
  } else {
    contenido = (
      <>
        <p className="apoyo">Para que te lleguen, dale permiso a cada teléfono o computador que uses.</p>
        <button
          type="button"
          className={`boton pulsable ${estilos.activar}`}
          onClick={activar}
          aria-disabled={guardando}
        >
          {guardando ? "Activando…" : "Activar avisos"}
        </button>
      </>
    );
  }

  return (
    <div className={secciones.bloque}>
      <h2>En este dispositivo</h2>
      {contenido}
      <MensajeDeFallo fallo={fallo} />
    </div>
  );
}

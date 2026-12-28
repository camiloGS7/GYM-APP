"use client";

import Link from "next/link";
import { Icono } from "@/componentes/icono";
import { conMayuscula, nombreDelDia, resumirPlan } from "@/lib/formato";
import { RUTAS } from "@/lib/rutina";
import estilos from "../../secciones.module.css";
import { AvisoGuardado } from "../../aviso-guardado";
import { useAjustes } from "../datos";
import { Volver } from "../../volver";
import { useDia } from "./usar-dia";
import propios from "./rutina.module.css";

// Los siete días. En el teléfono es la pantalla "Rutina semanal"; en escritorio también acompaña al
// menú cuando abres Ajustes.
export function Semana({ Titulo = "h1" }: { Titulo?: "h1" | "h2" }) {
  const { semana, sinRutina, esEjemplo, desdeManana } = useAjustes();

  return (
    <section className={estilos.pantalla}>
      <header>
        <Volver a="/ajustes" soloTelefono>
          Ajustes
        </Volver>
        <Titulo>Rutina semanal</Titulo>
      </header>
      <AvisoGuardado>
        {sinRutina ? "Toca cada día que entrenas y ponle sus ejercicios." : "Toca un día para cambiar sus ejercicios."}
      </AvisoGuardado>
      <ul className={estilos.lista}>
        {semana.map(({ diaSemana }) => (
          <Fila key={diaSemana} diaSemana={diaSemana} />
        ))}
      </ul>
      <p className="apoyo">
        {esEjemplo && "Esta rutina es de ejemplo: al cambiarla pasa a ser tuya. "}
        {desdeManana
          ? "Hoy ya entrenaste, así que los cambios valen desde mañana."
          : "Los cambios valen desde hoy. Lo que ya entrenaste no se modifica."}
      </p>
    </section>
  );
}

function Fila({ diaSemana }: { diaSemana: number }) {
  const { antes, hayCambios } = useDia(diaSemana);
  return (
    <li>
      <Link
        href={`/ajustes/rutina/${RUTAS[diaSemana - 1]}`}
        prefetch
        className={`${estilos.fila} ${propios.dia} pulsable`}
      >
        <span className={propios.cual}>{conMayuscula(nombreDelDia(diaSemana))}</span>
        <span className={estilos.textos}>
          {antes.esDescanso ? <span className={propios.descanso}>Descanso</span> : antes.nombre}
          {hayCambios ? (
            <span className={propios.sinGuardar}>Cambios sin guardar</span>
          ) : (
            !antes.esDescanso && <span className={estilos.detalle}>{resumirPlan(antes.ejercicios)}</span>
          )}
        </span>
        <Icono nombre="derecha" lado={20} />
      </Link>
    </li>
  );
}

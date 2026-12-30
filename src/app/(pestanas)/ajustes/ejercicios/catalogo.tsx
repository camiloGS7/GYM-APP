"use client";

import Link from "next/link";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Icono } from "@/componentes/icono";
import { GRUPOS, LISTA_GRUPOS, ordenar, type Ejercicio } from "@/lib/ejercicios";
import { escribirNumero } from "@/lib/formato";
import { useMemoria } from "../../memoria";
import { recuperarEjercicio } from "../acciones";
import estilos from "../../secciones.module.css";
import { AvisoGuardado } from "../../aviso-guardado";
import { useAjustes } from "../datos";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { Volver } from "../../volver";
import propios from "./ejercicios.module.css";

export function Catalogo() {
  const { catalogo } = useAjustes();
  const ejercicios = ordenar(catalogo.filter(({ archivado }) => !archivado));
  const archivados = ordenar(catalogo.filter(({ archivado }) => archivado));
  const ejemplos = ejercicios.filter(({ esEjemplo }) => esEjemplo).length;

  return (
    <section className={estilos.pantalla}>
      <header>
        <Volver a="/ajustes" soloTelefono>
          Ajustes
        </Volver>
        <div className={propios.titulo}>
          <h1>Ejercicios</h1>
          <Link href="/ajustes/ejercicios/nuevo" className={`${propios.crear} pulsable`}>
            <Icono nombre="mas" lado={20} grosor={3} />
            Crear
          </Link>
        </div>
      </header>
      <AvisoGuardado>
        {ejercicios.length} en tu catálogo{ejemplos > 0 && `, ${ejemplos} de ejemplo`}
      </AvisoGuardado>

      {ejercicios.length === 0 && (
        <EstadoVacio icono="pesa" titulo="Tu catálogo está vacío">
          Crea los ejercicios que haces y luego ponlos en los días de tu rutina.
        </EstadoVacio>
      )}
      {LISTA_GRUPOS.map((grupo) => {
        const delGrupo = ejercicios.filter((ejercicio) => ejercicio.grupo === grupo);
        if (delGrupo.length === 0) return null;
        return (
          <section key={grupo}>
            <h2 className={estilos.grupo}>{GRUPOS[grupo]}</h2>
            <ul className={estilos.lista}>
              {delGrupo.map((ejercicio) => (
                <li key={ejercicio.id}>
                  <Link href={`/ajustes/ejercicios/editar?id=${ejercicio.id}`} className={`${estilos.fila} pulsable`}>
                    <span className={estilos.textos}>{ejercicio.nombre}</span>
                    <span className={estilos.cuenta}>{escribirUltimo(ejercicio)}</span>
                    <Icono nombre="derecha" lado={20} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {archivados.length > 0 && <Archivados ejercicios={archivados} />}
    </section>
  );
}

// El peso más alto de la última vez
function escribirUltimo({ ultimo }: Ejercicio) {
  if (!ultimo) return "nuevo";
  return ultimo.pesoKg === null ? "sin peso" : `${escribirNumero(ultimo.pesoKg)} kg`;
}

function Archivados({ ejercicios }: { ejercicios: Ejercicio[] }) {
  const { respuesta, despachar } = useMemoria();
  const { guardando, fallo, guardar } = useGuardar();

  function recuperar({ id, nombre }: Ejercicio) {
    guardar(async () => {
      await recuperarEjercicio(id);
      const aviso = { ruta: "/ajustes/ejercicios", texto: `Recuperaste ${nombre}.` };
      return { despues: () => despachar({ tipo: "guardado", aviso }) };
    });
  }

  return (
    <section>
      <h2 className={estilos.grupo}>Archivados</h2>
      <ul className={estilos.lista}>
        {ejercicios.map((ejercicio) => (
          <li key={ejercicio.id} className={estilos.fila}>
            <span className={`${estilos.textos} ${propios.archivado}`}>{ejercicio.nombre}</span>
            {respuesta !== "sinRed" && (
              <button
                type="button"
                className={`${propios.recuperar} pulsable`}
                onClick={() => recuperar(ejercicio)}
                aria-disabled={guardando}
                aria-label={`Recuperar ${ejercicio.nombre}`}
              >
                Recuperar
              </button>
            )}
          </li>
        ))}
      </ul>
      <MensajeDeFallo fallo={fallo} />
    </section>
  );
}

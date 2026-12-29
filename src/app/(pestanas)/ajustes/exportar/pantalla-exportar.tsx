"use client";

import { use, useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import { EstadoVacio } from "@/componentes/estado-vacio";
import { Icono, type NombreIcono } from "@/componentes/icono";
import type { Exportacion } from "@/lib/exportar";
import { escribirNumero, plural } from "@/lib/formato";
import { MensajeDeFallo } from "../../guardar";
import { useActualizarAlGuardar, useActualizarAlVolver } from "../../llegada";
import secciones from "../../secciones.module.css";
import { Volver } from "../../volver";
import { entregar } from "./entregar";

type Parte = { parte: keyof Exportacion["cuenta"]; icono: NombreIcono; nombre: string; detalle: string };

const PARTES: Parte[] = [
  { parte: "series", icono: "pesa", nombre: "Series", detalle: "Con su peso, repeticiones, RIR y nota" },
  { parte: "agua", icono: "gota", nombre: "Agua", detalle: "El total de cada día" },
  { parte: "medidas", icono: "cuerpo", nombre: "Peso corporal y medidas", detalle: "Los que has anotado" },
  { parte: "faltas", icono: "calendario", nombre: "Faltas", detalle: "Los motivos que has anotado" },
];

export function PantallaExportar({ lectura }: { lectura: Promise<Exportacion> }) {
  const exportacion = use(lectura);
  useActualizarAlVolver();
  useActualizarAlGuardar(exportacion);
  const { cuenta } = exportacion;

  return (
    <section className={secciones.pantalla}>
      <header>
        <Volver a="/ajustes" soloTelefono>
          Ajustes
        </Volver>
        <h1>Exportar a CSV</h1>
      </header>
      {PARTES.every(({ parte }) => cuenta[parte] === 0) ? (
        <EstadoVacio icono="descargar" titulo="Aún no hay nada que exportar">
          Cuando entrenes o anotes agua, aquí podrás llevarte una copia.
        </EstadoVacio>
      ) : (
        <>
          <p className="apoyo">
            Una copia de todo lo que has anotado, en una tabla que abren Excel, Numbers y Google Sheets.
          </p>
          <ul className={secciones.lista}>
            {PARTES.map(({ parte, icono, nombre, detalle }) => (
              <li key={parte} className={secciones.fila}>
                <Icono nombre={icono} />
                <span className={secciones.textos}>
                  {nombre}
                  <span className={secciones.detalle}>{detalle}</span>
                </span>
                <span className={secciones.cuenta}>
                  {parte === "series" ? escribirNumero(cuenta.series) : plural(cuenta[parte], "día")}
                </span>
              </li>
            ))}
          </ul>
          <Entrega {...exportacion} />
        </>
      )}
    </section>
  );
}

function Entrega({ nombre, texto }: Pick<Exportacion, "nombre" | "texto">) {
  const [aviso, setAviso] = useState("");
  const [fallo, setFallo] = useState<{ texto: string } | null>(null);
  useAlSalir(limpiar);

  function limpiar() {
    setAviso("");
    setFallo(null);
  }

  async function exportar() {
    limpiar();
    // La marca del principio le dice a Excel que las tildes van en UTF-8. Se pone aquí y no en el servidor porque
    // el navegador la quita de los textos que recibe.
    const archivo = new File(["\uFEFF", texto], nombre, { type: "text/csv" });
    try {
      const como = await entregar(archivo);
      if (como === "compartido") setAviso(`Exportaste ${nombre}.`);
      if (como === "descargado") setAviso(`Se descargó ${nombre}.`);
    } catch {
      setFallo({ texto: "No se pudo exportar. Inténtalo otra vez en un momento." });
    }
  }

  return (
    <div className={secciones.bloque}>
      <button type="button" className="boton pulsable" onClick={exportar}>
        Exportar
      </button>
      <p role="status" className={`${secciones.aviso} apoyo`} data-guardado={aviso ? true : undefined}>
        {aviso && <Icono nombre="chulo" lado={20} grosor={3} />}
        {aviso}
      </p>
      <MensajeDeFallo fallo={fallo} />
      <p className={secciones.detalle}>En el iPhone eliges si guardarlo en Archivos o enviarlo.</p>
    </div>
  );
}

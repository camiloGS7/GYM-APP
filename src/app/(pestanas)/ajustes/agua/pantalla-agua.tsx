"use client";

import { useId, useRef, useState } from "react";
import campos from "@/componentes/campos.module.css";
import { Contador } from "@/componentes/contador";
import { Icono } from "@/componentes/icono";
import {
  comoSeGuarda,
  LARGO_ENVASE,
  LIMITES_AGUA,
  MAXIMO_ENVASES,
  mismosAjustes,
  type AjustesAgua,
  type Envase,
} from "@/lib/agua";
import { escribirNumero } from "@/lib/formato";
import { AvisoGuardado } from "../../aviso-guardado";
import { MensajeDeFallo, useGuardar } from "../../guardar";
import { useMemoria } from "../../memoria";
import secciones from "../../secciones.module.css";
import { Volver } from "../../volver";
import { guardarAgua } from "../acciones";
import { useAjustes } from "../datos";
import estilos from "./agua.module.css";

const METAS = deACada(100, LIMITES_AGUA.meta);
const TAMANOS = deACada(50, LIMITES_AGUA.envase);

function deACada(paso: number, [minimo, maximo]: readonly [number, number]) {
  return Array.from({ length: (maximo - minimo) / paso + 1 }, (_, i) => minimo + i * paso);
}

// Lo que cambias aquí solo llega a la base con "Guardar cambios".
export function PantallaAgua() {
  const { agua } = useAjustes();
  const { despachar } = useMemoria();
  const { guardando, fallo, guardar } = useGuardar();
  const [borrador, setBorrador] = useState<AjustesAgua | null>(null); // null: como está guardado
  const [abierto, setAbierto] = useState<number | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  const ahora = borrador ?? agua;
  const { metaEntreno, metaDescanso, envases } = ahora;
  const hayCambios = !mismosAjustes(agua, comoSeGuarda(ahora));

  function cambiar(parte: Partial<AjustesAgua>) {
    setBorrador({ ...ahora, ...parte });
    despachar({ tipo: "visto" }); // lo que guardaste antes ya no es lo que ves
  }

  function anadir() {
    cambiar({ envases: [...envases, { nombre: "", ml: 500 }] });
    setAbierto(envases.length);
  }

  function quitar(i: number) {
    cambiar({ envases: envases.toSpliced(i, 1) });
    setAbierto(null);
    titulo.current?.focus(); // el botón que tenía el foco ya no existe
  }

  function descartar() {
    setBorrador(null);
    setAbierto(null);
  }

  function alGuardar() {
    guardar(async () => {
      await guardarAgua(comoSeGuarda(ahora));
      return {
        despues() {
          // Si alcanzaste a cambiarle algo más, eso todavía no está guardado.
          setBorrador((actual) => (actual === borrador ? null : actual));
          setAbierto(null);
          despachar({ tipo: "guardado", aviso: { ruta: "/ajustes/agua", texto: "Cambios guardados." } });
        },
      };
    });
  }

  // Con lo que más tomas se entiende mejor que en mililitros
  const enEnvases = (meta: number) => {
    const { nombre, ml } = comoSeGuarda(ahora).envases[0];
    return `${escribirNumero(Math.round((meta / ml) * 10) / 10)} × ${nombre}`;
  };

  return (
    <section className={secciones.pantalla}>
      <header>
        <Volver a="/ajustes" soloTelefono>
          Ajustes
        </Volver>
        <h1>Agua</h1>
      </header>
      <AvisoGuardado />

      <div className={secciones.bloque}>
        <h2>Meta diaria</h2>
        <div className={secciones.lista}>
          <Contador
            nombre="Al entrenar"
            detalle={enEnvases(metaEntreno)}
            valor={metaEntreno}
            valores={METAS}
            unidad="ml"
            alCambiar={(meta) => cambiar({ metaEntreno: meta })}
          />
          <Contador
            nombre="En descanso"
            detalle={enEnvases(metaDescanso)}
            valor={metaDescanso}
            valores={METAS}
            unidad="ml"
            alCambiar={(meta) => cambiar({ metaDescanso: meta })}
          />
        </div>
        <p className={secciones.nota}>
          Es un punto de partida: ajústalo según tu sed y el calor. Si tienes alguna condición renal o cardíaca,
          consúltalo antes con un médico.
        </p>
      </div>

      <div className={secciones.bloque}>
        <h2 ref={titulo} tabIndex={-1}>
          Envases
        </h2>
        <p className="apoyo">Son los botones que ves en Hoy.</p>
        <ul className={secciones.lista}>
          {envases.map((envase, i) => (
            <Renglon
              key={i}
              envase={envase}
              abierto={abierto === i}
              esUnico={envases.length === 1}
              alAbrir={() => setAbierto(abierto === i ? null : i)}
              alCambiar={(parte) => cambiar({ envases: envases.with(i, { ...envase, ...parte }) })}
              alQuitar={() => quitar(i)}
            />
          ))}
        </ul>
        {envases.length < MAXIMO_ENVASES && (
          <button type="button" className="boton secundario pulsable" onClick={anadir}>
            <Icono nombre="mas" />
            Añadir envase
          </button>
        )}
      </div>

      {(hayCambios || fallo) && (
        <div className={secciones.pie}>
          <MensajeDeFallo fallo={fallo} />
          {hayCambios && (
            <div className={secciones.botones}>
              <button
                type="button"
                className="boton secundario pulsable"
                onClick={() => !guardando && descartar()}
                aria-disabled={guardando}
              >
                Descartar
              </button>
              <button type="button" className="boton pulsable" onClick={alGuardar} aria-disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

type PropsRenglon = {
  envase: Envase;
  abierto: boolean;
  esUnico: boolean;
  alAbrir: () => void;
  alCambiar: (parte: Partial<Envase>) => void;
  alQuitar: () => void;
};

function Renglon({ envase: { nombre, ml }, abierto, esUnico, alAbrir, alCambiar, alQuitar }: PropsRenglon) {
  const id = useId();
  const visible = nombre.trim() || "Envase";
  return (
    <li>
      <Contador nombre={visible} valor={ml} valores={TAMANOS} unidad="ml" alCambiar={(nuevo) => alCambiar({ ml: nuevo })}>
        <button
          type="button"
          className={`${estilos.nombre} pulsable`}
          aria-expanded={abierto}
          aria-controls={abierto ? id : undefined}
          onClick={alAbrir}
        >
          <span>{visible}</span>
          <Icono nombre="lapiz" lado={20} />
        </button>
      </Contador>
      {abierto && (
        <div id={id} className={estilos.detalle}>
          <div className={campos.texto}>
            <label htmlFor={`${id}-nombre`}>Nombre</label>
            <input
              id={`${id}-nombre`}
              value={nombre}
              onChange={(evento) => alCambiar({ nombre: evento.target.value })}
              onKeyDown={(evento) => evento.key === "Enter" && evento.currentTarget.blur()}
              placeholder="Por ejemplo, Termo"
              maxLength={LARGO_ENVASE}
              autoComplete="off"
              enterKeyHint="done"
              autoFocus={nombre === ""}
            />
          </div>
          {!esUnico && (
            <button type="button" className={`${estilos.quitar} pulsable`} onClick={alQuitar}>
              Quitar envase
            </button>
          )}
        </div>
      )}
    </li>
  );
}

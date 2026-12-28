"use client";

import { useId, useRef, useState } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import campos from "@/componentes/campos.module.css";
import { Icono } from "@/componentes/icono";
import { Interruptor } from "@/componentes/interruptor";
import { conMayuscula, nombreDelDia, unirConY } from "@/lib/formato";
import {
  comoSeGuarda,
  EJERCICIOS_POR_DIA,
  gemelosDe,
  LARGO_NOMBRE_DIA,
  objetivoInicial,
  tocayosDe,
  type Gemelo,
} from "@/lib/rutina";
import { useMemoria } from "../../../memoria";
import { guardarRutina } from "../../acciones";
import estilos from "../../../secciones.module.css";
import { useAjustes } from "../../datos";
import { MensajeDeFallo, useGuardar } from "../../../guardar";
import { Volver } from "../../../volver";
import propios from "../rutina.module.css";
import { useDia } from "../usar-dia";
import { HojaAnadir } from "./hoja-anadir";
import { HojaGemelos } from "./hoja-gemelos";
import { ListaEjercicios } from "./lista-ejercicios";

const SEMANA = "/ajustes/rutina";

// Lo que cambias aquí es un borrador: solo llega a la base con "Guardar cambios".
export function PantallaDia({ diaSemana }: { diaSemana: number }) {
  const { semana } = useAjustes();
  const { borrador, antes, ahora, hayCambios, cambiar, descartar } = useDia(diaSemana);
  const { despachar } = useMemoria();
  const { guardando, esperando, fallo, guardar } = useGuardar();
  const titulo = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const [anadiendo, setAnadiendo] = useState(false);
  const [gemelos, setGemelos] = useState<Gemelo[]>([]);
  const dia = nombreDelDia(diaSemana);

  useAlSalir(() => setGemelos([])); // también si te vas mientras se guarda

  const { ejercicios } = ahora;
  const modelo = ejercicios.length === 0 && tocayosDe(semana, ahora).find((otro) => otro.ejercicios.length > 0);

  function alGuardar() {
    const conCambios = gemelosDe(semana, antes, comoSeGuarda(ahora));
    if (conCambios.length > 0) setGemelos(conCambios);
    else enviar([]);
  }

  function enviar(copias: Gemelo[]) {
    const cambios = [
      { antes, ahora: comoSeGuarda(ahora) },
      ...copias.map((gemelo) => ({ antes: semana[gemelo.dia.diaSemana - 1], ahora: gemelo.dia })),
    ];
    guardar(async () => {
      if ((await guardarRutina(cambios)) === "cambio") {
        return {
          fallo: "Este día cambió en otro lugar mientras lo editabas. Revisa cómo quedó antes de guardar otra vez.",
          despues: () => setGemelos([]),
        };
      }
      const dias = cambios.map((cambio) => cambio.ahora.diaSemana).toSorted((a, b) => a - b);
      const texto = `Cambios guardados en ${unirConY(dias.map(nombreDelDia))}.`;
      return {
        despues: () => despachar({ tipo: "guardado", borrador, aviso: { ruta: SEMANA, texto } }),
        volverA: SEMANA,
      };
    });
  }

  return (
    <section className={estilos.pantalla}>
      <header>
        <Volver a={SEMANA}>Rutina</Volver>
        <div className={propios.titulo}>
          <h1>{conMayuscula(dia)}</h1>
          <Interruptor activo={ahora.esDescanso} alCambiar={(esDescanso) => cambiar({ esDescanso })}>
            Descanso
          </Interruptor>
        </div>
      </header>

      {ahora.esDescanso ? (
        <p className="apoyo">
          Los días de descanso no cuentan para la racha y sirven para recuperar una falta.{" "}
          {ejercicios.length > 0
            ? "Si apagas Descanso, vuelven sus ejercicios."
            : "Si entrenas este día, apaga Descanso."}
        </p>
      ) : (
        <>
          <div className={campos.texto}>
            <label htmlFor={`${id}-nombre`}>Nombre</label>
            <input
              id={`${id}-nombre`}
              value={ahora.nombre}
              onChange={(evento) => cambiar({ nombre: evento.target.value })}
              onKeyDown={(evento) => evento.key === "Enter" && evento.currentTarget.blur()}
              placeholder="Por ejemplo, Pierna"
              maxLength={LARGO_NOMBRE_DIA}
              autoComplete="off"
              enterKeyHint="done"
            />
          </div>
          <div className={propios.ejercicios}>
            <h2 ref={titulo} tabIndex={-1}>
              Ejercicios
            </h2>
            {ejercicios.length === 0 ? (
              <p className="tarjeta apoyo">Todavía no hay ninguno. Añade el primero.</p>
            ) : (
              <ListaEjercicios
                diaSemana={diaSemana}
                alQuitar={(quitado) => {
                  cambiar({ ejercicios: ejercicios.filter(({ ejercicioId }) => ejercicioId !== quitado) });
                  titulo.current?.focus(); // el botón que tenía el foco ya no existe
                }}
              />
            )}
            {modelo && (
              <button
                type="button"
                className="boton secundario pulsable"
                onClick={() => cambiar({ ejercicios: modelo.ejercicios })}
              >
                Copiar los del {nombreDelDia(modelo.diaSemana)}
              </button>
            )}
            {ejercicios.length < EJERCICIOS_POR_DIA && (
              <button type="button" className="boton secundario pulsable" onClick={() => setAnadiendo(true)}>
                <Icono nombre="mas" />
                Añadir ejercicio
              </button>
            )}
          </div>
        </>
      )}

      {(hayCambios || fallo) && (
        <div className={estilos.pie}>
          <MensajeDeFallo fallo={gemelos.length === 0 ? fallo : null} />
          {hayCambios && (
            <div className={estilos.botones}>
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

      <HojaAnadir
        abierta={anadiendo}
        alCerrar={() => setAnadiendo(false)}
        diaSemana={diaSemana}
        alElegir={(ejercicioId) => {
          cambiar({ ejercicios: [...ejercicios, { ejercicioId, ...objetivoInicial(semana, ejercicioId) }] });
          setAnadiendo(false);
        }}
      />
      <HojaGemelos
        gemelos={gemelos}
        dia={ahora}
        alCerrar={() => (!guardando || esperando) && setGemelos([])}
        alGuardar={enviar}
        guardando={guardando}
        fallo={fallo}
      />
    </section>
  );
}

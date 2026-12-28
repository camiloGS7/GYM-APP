"use client";

import { useId, useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { useAlSalir } from "@/componentes/al-salir";
import campos from "@/componentes/campos.module.css";
import { Contador } from "@/componentes/contador";
import { Icono } from "@/componentes/icono";
import { Interruptor } from "@/componentes/interruptor";
import {
  GRUPOS,
  LARGO_NOMBRE,
  LARGO_NOTA,
  limpiar,
  LISTA_GRUPOS,
  revisarEjercicio,
  SALTOS_KG,
  type DatosEjercicio,
  type ErrorEjercicio,
} from "@/lib/ejercicios";
import { guardarEjercicio } from "../acciones";
import estilos from "../ajustes.module.css";
import { useAjustes } from "../datos";
import { MensajeDeFallo, useGuardar } from "../guardar";
import { Volver } from "../volver";
import propios from "./ejercicios.module.css";

const NUEVO: DatosEjercicio = { nombre: "", grupo: null, usaPeso: true, saltoKg: 2.5, nota: "" };

type Props = {
  titulo: string;
  original?: DatosEjercicio & { id: string }; // sin él, crea uno nuevo
  volverA: string;
  textoVolver?: string;
  alGuardar: (id: string, nombre: string) => void;
  series?: ReactNode; // si lo creas para un día, sus series y repeticiones
  children?: ReactNode;
};

export function Formulario({ titulo, original, volverA, textoVolver, alGuardar, series, children }: Props) {
  const { catalogo } = useAjustes();
  const { guardando, fallo, guardar } = useGuardar();
  const id = useId();
  const [cambios, setCambios] = useState<Partial<DatosEjercicio>>({});
  const [error, setError] = useState<ErrorEjercicio | null>(null);
  const campoNombre = useRef<HTMLInputElement>(null);
  const primerMusculo = useRef<HTMLInputElement>(null);
  const acabado = useRef(false);

  const { nombre, grupo, usaPeso, saltoKg, nota } = { ...(original ?? NUEVO), ...cambios };

  // Lo que escribiste sigue ahí si vuelves. Si ya guardaste o cancelaste, empieza limpia.
  useAlSalir(() => {
    if (!acabado.current) return;
    acabado.current = false;
    setCambios({});
    setError(null);
  });

  function cambiar(parte: Partial<DatosEjercicio>) {
    setCambios({ ...cambios, ...parte });
    if (error && error.campo in parte) setError(null);
  }

  function mostrar(nuevo: ErrorEjercicio) {
    setError(nuevo);
    (nuevo.campo === "nombre" ? campoNombre : primerMusculo).current?.focus();
  }

  function alEnviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = { nombre, grupo, usaPeso, saltoKg, nota };
    const falta = revisarEjercicio(datos, catalogo, original?.id);
    if (falta) return mostrar(falta);

    guardar(async () => {
      const resultado = await guardarEjercicio(datos, original?.id);
      if ("error" in resultado) return { despues: () => mostrar(resultado.error) };
      acabado.current = true;
      return { despues: () => alGuardar(resultado.id, limpiar(nombre)), volverA };
    });
  }

  function mensaje(campo: ErrorEjercicio["campo"]) {
    if (error?.campo !== campo) return null;
    return (
      <p role="alert" id={`${id}-error`} className={propios.error}>
        <Icono nombre="alerta" lado={20} />
        {error.mensaje}
      </p>
    );
  }

  const conError = (campo: ErrorEjercicio["campo"]) => {
    return error?.campo === campo && { "aria-invalid": true, "aria-describedby": `${id}-error` };
  };
  const hayCambios = Object.keys(cambios).length > 0;

  return (
    <form className={estilos.pantalla} onSubmit={alEnviar} noValidate>
      <header>
        <Volver a={volverA} alSalir={() => (acabado.current = true)}>
          {textoVolver && !hayCambios ? textoVolver : "Cancelar"}
        </Volver>
        <h1>{titulo}</h1>
      </header>

      <div className={campos.texto}>
        <label htmlFor={`${id}-nombre`}>Nombre</label>
        <input
          {...conError("nombre")}
          ref={campoNombre}
          id={`${id}-nombre`}
          value={nombre}
          onChange={(evento) => cambiar({ nombre: evento.target.value })}
          onKeyDown={(evento) => {
            if (evento.key !== "Enter") return;
            evento.preventDefault(); // solo cierra el teclado: todavía falta elegir lo demás
            evento.currentTarget.blur();
          }}
          placeholder="Por ejemplo, Prensa"
          maxLength={LARGO_NOMBRE}
          autoComplete="off"
          enterKeyHint="done"
        />
        {mensaje("nombre")}
      </div>

      <fieldset role="radiogroup" className={propios.musculos} {...conError("grupo")}>
        <legend>Músculo principal</legend>
        <div className={propios.opciones}>
          {LISTA_GRUPOS.map((opcion, i) => (
            <label key={opcion} className="pulsable">
              <input
                ref={i === 0 ? primerMusculo : undefined}
                type="radio"
                name={`${id}-grupo`}
                className="oculto"
                checked={grupo === opcion}
                onChange={() => cambiar({ grupo: opcion })}
              />
              {GRUPOS[opcion]}
            </label>
          ))}
        </div>
        {mensaje("grupo")}
      </fieldset>

      {series}

      <div className={estilos.lista}>
        <div className={propios.peso}>
          <Interruptor activo={usaPeso} alCambiar={(activo) => cambiar({ usaPeso: activo })}>
            Usa peso
          </Interruptor>
        </div>
        {usaPeso && (
          <Contador
            nombre="Salto de peso"
            detalle="Por cada toque"
            valor={saltoKg}
            valores={SALTOS_KG}
            unidad="kg"
            alCambiar={(salto) => cambiar({ saltoKg: salto })}
          />
        )}
      </div>

      <div className={campos.texto}>
        <label htmlFor={`${id}-nota`}>Nota fija</label>
        <textarea
          id={`${id}-nota`}
          rows={2}
          value={nota}
          onChange={(evento) => cambiar({ nota: evento.target.value })}
          placeholder="Asiento, agarre o ajuste de la máquina"
          maxLength={LARGO_NOTA}
        />
      </div>

      {children}

      <div className={estilos.pie}>
        <MensajeDeFallo fallo={fallo} />
        <button className="boton pulsable" aria-disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar ejercicio"}
        </button>
      </div>
    </form>
  );
}

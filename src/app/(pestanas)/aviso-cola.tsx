"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useOffline } from "next/offline";
import { Aviso } from "./aviso";
import { useMemoria } from "./memoria";

// En Hoy y Entrenamiento también avisa que lo que ves es la copia, aunque no falte nada por enviar.
export function AvisoDelDia() {
  const { cola, respuesta } = useMemoria();
  const router = useRouter();
  const sinConexion = useOffline() || respuesta === "sinRed";
  const esperaNuevos = respuesta === "fallo";

  // Si un cambio se guardó, la base volvió: trae lo que antes no se pudo.
  useEffect(() => {
    if (esperaNuevos && cola.guardadoEn) router.refresh();
  }, [esperaNuevos, cola.guardadoEn, router]);

  const aqui = (
    <>
      Se guarda en <span className="solo-telefono">el teléfono</span>
      <span className="solo-escritorio">este equipo</span>.
    </>
  );

  if (cola.fallo === "sesion") return <AvisoCola />;
  if (sinConexion) return <Aviso icono="sinRed">Sin conexión. {aqui}</Aviso>;
  if (!esperaNuevos || cola.fallo || cola.huboRechazo) return <AvisoCola />;
  return (
    <Aviso
      accion={
        <button type="button" className="pulsable" onClick={() => router.refresh()}>
          Reintentar
        </button>
      }
    >
      No se pudo actualizar. {aqui}
    </Aviso>
  );
}

// Aparece cuando algo de lo que confirmaste no llegó a la base.
export function AvisoCola() {
  const { cola, despachar } = useMemoria();

  if (cola.fallo === "conexion") {
    return (
      <Aviso
        accion={
          <button type="button" className="pulsable" onClick={() => despachar({ tipo: "reintentar" })}>
            {cola.enviando ? "Reintentando…" : "Reintentar"}
          </button>
        }
      >
        Hay cambios por enviar. Se guardan en este dispositivo hasta que haya conexión.
      </Aviso>
    );
  }
  if (cola.fallo === "sesion") {
    return (
      <Aviso
        accion={
          <Link href="/entrar" className="pulsable">
            Entrar
          </Link>
        }
      >
        Tu sesión se cerró. Entra otra vez y se guardará lo que falta.
      </Aviso>
    );
  }
  if (cola.huboRechazo) {
    return (
      <Aviso
        accion={
          <button type="button" className="pulsable" onClick={() => window.location.reload()}>
            Recargar
          </button>
        }
      >
        Un cambio no se pudo guardar. Recarga para ver lo que sí quedó.
      </Aviso>
    );
  }
  return null;
}

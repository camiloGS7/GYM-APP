import { leerAjustesDeAgua } from "@/servidor/agua";
import { estaActivo, leerAjustesDeAvisos } from "@/servidor/avisos";
import { leerCatalogo } from "@/servidor/ejercicios";
import { clavePublica } from "@/servidor/envio";
import { leerRutina } from "@/servidor/rutina";
import { exigirSesion } from "@/servidor/sesion";
import { db } from "@/prisma/db";
import { ProveedorAjustes, type Ajustes, type Avisos } from "./datos";
import { Marco } from "./marco";

// No espera la lectura: la entrega como promesa. El menú aparece de una vez y cada pantalla espera
// sus datos por su cuenta.
export default function LayoutAjustes({ children }: LayoutProps<"/ajustes">) {
  // En tu computador la escribe el CLI de Neon. En Railway no existe.
  const { NEON_BRANCH = "production" } = process.env;
  return (
    <ProveedorAjustes datos={leerAjustes()}>
      <Marco esDesarrollo={NEON_BRANCH !== "production"}>{children}</Marco>
    </ProveedorAjustes>
  );
}

async function leerAjustes(): Promise<Ajustes> {
  const { id, sesionId } = await exigirSesion();
  const { hoy, ultima, desde, semana } = await leerRutina(db.orm.public, id);
  return {
    semana,
    catalogo: await leerCatalogo(id),
    sinRutina: ultima === null,
    esEjemplo: ultima?.esEjemplo ?? false,
    desdeManana: desde > hoy,
    agua: await leerAjustesDeAgua(id),
    avisos: leerAvisos(id, sesionId),
  };
}

async function leerAvisos(usuarioId: string, sesionId: string): Promise<Avisos> {
  return {
    ajustes: await leerAjustesDeAvisos(usuarioId),
    activo: await estaActivo(sesionId),
    clave: clavePublica(),
  };
}

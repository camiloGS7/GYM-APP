import { leerCatalogo } from "@/servidor/ejercicios";
import { leerRutina } from "@/servidor/rutina";
import { exigirSesion } from "@/servidor/sesion";
import { db } from "@/prisma/db";
import { ProveedorAjustes, type Ajustes } from "./datos";
import { Marco } from "./marco";

// No espera la lectura: la entrega como promesa. El menú aparece de una vez y cada pantalla espera
// sus datos por su cuenta.
export default function LayoutAjustes({ children }: LayoutProps<"/ajustes">) {
  return (
    <ProveedorAjustes datos={leerAjustes()}>
      <Marco>{children}</Marco>
    </ProveedorAjustes>
  );
}

async function leerAjustes(): Promise<Ajustes> {
  const { id } = await exigirSesion();
  const { hoy, ultima, desde, semana } = await leerRutina(db.orm.public, id);
  return {
    semana,
    catalogo: await leerCatalogo(id),
    sinRutina: ultima === null,
    esEjemplo: ultima?.esEjemplo ?? false,
    desdeManana: desde > hoy,
  };
}

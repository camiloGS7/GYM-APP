import { leerAjustes } from "@/servidor/ajustes";
import { exigirSesion } from "@/servidor/sesion";
import { ProveedorAjustes } from "./datos";
import { Marco } from "./marco";

// No espera la lectura: la entrega como promesa. El menú aparece de una vez y cada pantalla espera
// sus datos por su cuenta.
export default function LayoutAjustes({ children }: LayoutProps<"/ajustes">) {
  // En tu computador la escribe el CLI de Neon. En Railway no existe.
  const { NEON_BRANCH = "production" } = process.env;
  return (
    <ProveedorAjustes datos={exigirSesion().then(leerAjustes)}>
      <Marco esDesarrollo={NEON_BRANCH !== "production"}>{children}</Marco>
    </ProveedorAjustes>
  );
}

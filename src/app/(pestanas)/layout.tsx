import { Navegacion } from "@/componentes/navegacion";
import estilos from "./layout.module.css";
import { ProveedorMemoria } from "./memoria";

// Marco de las pantallas con pestañas. Al cambiar de una a otra solo se reemplaza "children":
// la barra sigue montada y por eso su indicador puede deslizarse.
export default function LayoutPestanas({ children }: LayoutProps<"/">) {
  return (
    <ProveedorMemoria>
      <div className={estilos.marco}>
        {children}
        <Navegacion />
      </div>
    </ProveedorMemoria>
  );
}

import estilos from "./secciones.module.css";

// Solo se ve si la base tarda: aparece a los 400 ms.
export function CargandoSeccion() {
  return (
    <div className={`${estilos.cargando} cargando`} role="status">
      <span className="oculto">Cargando</span>
      <div />
      <div className="tarjeta" />
    </div>
  );
}

// Te entrega un archivo. En el teléfono abre el menú de compartir, donde eliges guardarlo o enviarlo: en la app
// instalada del iPhone, una descarga deja una pantalla de la que solo se sale cerrando la app.
export async function entregar(archivo: File): Promise<"compartido" | "descargado" | "cancelado"> {
  const seToca = window.matchMedia("(pointer: coarse)").matches;
  if (seToca && navigator.canShare?.({ files: [archivo] })) {
    try {
      await navigator.share({ files: [archivo] });
      return "compartido";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelado"; // cerraste el menú
      throw error;
    }
  }

  const direccion = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = direccion;
  enlace.download = archivo.name;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(direccion), 60_000); // si se quita ya, algunos navegadores no lo descargan
  return "descargado";
}

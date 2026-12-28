// Un uuid al azar. "crypto.randomUUID" hace lo mismo, pero el navegador solo lo ofrece con https, y para
// abrir desde el iPhone la app que corre en tu computador se usa http.
export function nuevoId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // estos dos dicen que es de la versión 4, la que se hace al azar
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const texto = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return texto.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

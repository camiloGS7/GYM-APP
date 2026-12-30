// Next.js llama a esta función una vez, cuando arranca el servidor. Aquí empieza a correr el reloj de los avisos.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ponerEnHora } = await import("@/servidor/avisos");
  ponerEnHora();
  // La primera visita es la más lenta, porque estrena el código que dibuja las pantallas. Esa se la hace el servidor a
  // sí mismo. No la espera: hasta que esta función termine, no atiende a nadie.
  if (process.env.NODE_ENV === "production") {
    void fetch(`http://127.0.0.1:${process.env.PORT}/entrar`).catch(() => {});
  }
}

// Next.js llama a esta función una vez, cuando arranca el servidor. Aquí empieza a correr el reloj de los avisos.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ponerEnHora } = await import("@/servidor/avisos");
  ponerEnHora();
}

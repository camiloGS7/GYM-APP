"use server";

import { headers } from "next/headers";
import { auth } from "@/servidor/auth";
import { copiarCookies } from "@/servidor/sesion";

// Borra la sesión en la base y la cookie en este navegador. Tus otros dispositivos siguen dentro.
export async function salir() {
  await copiarCookies(await auth().api.signOut({ headers: await headers(), asResponse: true }));
}

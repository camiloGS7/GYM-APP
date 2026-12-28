import { defineConfig } from "@neon/config/v1";

// Lo que el proyecto usa de Neon, además de la base. Solo lo lee el comando "neon".
export default defineConfig({
  auth: false, // el inicio de sesión lo pone la app, con Better Auth
  // Las ramas nuevas son copias para ensayar y se borran solas a los 7 días. Se quedan la principal, que
  // es la real, y "desarrollo".
  branch: ({ name, isDefault, exists }) => (isDefault || exists || name === "desarrollo" ? {} : { ttl: "7d" }),
});

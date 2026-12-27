import { defineConfig } from "@neon/config/v1";

// Lo que el proyecto usa de Neon, además de la base. Solo lo lee el comando "neon".
export default defineConfig({
  auth: false, // el inicio de sesión lo pondrá la app, con Better Auth
  // Las ramas nuevas son copias para ensayar y se borran solas. La principal no se toca.
  branch: ({ isDefault, exists }) => (isDefault || exists ? {} : { ttl: "7d" }),
});

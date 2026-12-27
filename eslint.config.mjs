import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // Archivos que generan Next.js y Prisma
  globalIgnores([".next/**", "next-env.d.ts", "src/prisma/contract.d.ts", "migrations/**"]),
]);

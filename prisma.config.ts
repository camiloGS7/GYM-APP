import { existsSync } from "node:fs";
import { defineConfig as ormConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

// Solo lo usa el comando "prisma", que no lee .env.local por su cuenta.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default definePrismaConfig({
  orm: ormConfig({
    contract: "./src/prisma/contract.prisma",
    // Las migraciones usan la dirección directa. La app usa la otra, que reparte conexiones.
    db: { connection: process.env.DATABASE_URL_UNPOOLED },
  }),
  skills: { check: false },
});

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // En el build (p. ej. Vercel) puede no haber variable: generar el cliente no conecta a la base.
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  },
});

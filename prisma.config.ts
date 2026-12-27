import { defineConfig } from "prisma/config";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
export default defineConfig({
  schema: process.env.DATABASE_URL?.startsWith("postgres")
    ? "prisma/cloud.prisma"
    : "prisma/schema.prisma",
  datasource: {
    url:
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL ||
      "file:./clack.db",
  },
});

import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";
const singleton = globalThis as unknown as { db?: PrismaClient };
export const db = (singleton.db ??= new PrismaClient({
  adapter: process.env.DATABASE_URL?.startsWith("postgres")
    ? new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        max: 3,
        connectionTimeoutMillis: 10000,
      })
    : new PrismaBetterSqlite3({
        url: process.env.DATABASE_URL || "file:./clack.db",
      }),
}));

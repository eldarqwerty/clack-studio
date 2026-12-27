import { appendFileSync, existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL || "file:./clack.db";
if (!url.startsWith("file:")) throw Error("Expected a SQLite file URL");
appendFileSync(url.slice(5), "");

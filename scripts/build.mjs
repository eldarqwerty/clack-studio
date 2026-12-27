import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
const run = (command, ...args) =>
  execFileSync(command, args, { stdio: "inherit" });
run("prisma", "generate");
if (process.env.DATABASE_URL?.startsWith("postgres")) {
  if (!/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL))
    throw Error("CLACK requires a PostgreSQL URL");
  run("prisma", "migrate", "deploy");
  run("npm", "run", "seed");
}
run("next", "build");

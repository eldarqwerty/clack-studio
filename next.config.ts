import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  env: {
    NEXT_PUBLIC_CLACK_MODE:
      process.env.VERCEL && !process.env.DATABASE_URL ? "local" : "cloud",
  },
  poweredByHeader: false,
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  turbopack: { root: process.cwd() },
};
export default config;

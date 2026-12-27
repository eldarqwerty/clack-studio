import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 110000,
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3051",
    viewport: { width: 1440, height: 900 },
    channel: process.env.CI ? undefined : "chrome",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run setup && npm start -- -p 3051",
    env: { DATABASE_URL: "file:./playwright.db" },
    url: "http://127.0.0.1:3051",
    timeout: 120000,
  },
});

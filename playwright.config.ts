import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  // The GitHub Linux runner draws the full WebGL scene in software.
  timeout: process.env.CI ? 360000 : 110000,
  expect: { timeout: process.env.CI ? 45000 : 15000 },
  reporter: process.env.CI ? "list" : "line",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3051",
    viewport: { width: 1440, height: 900 },
    channel: process.env.CI ? "chromium" : "chrome",
    reducedMotion: process.env.CI ? "reduce" : "no-preference",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command:
      "npm run setup && node --import tsx tests/moderator.ts && npm start -- -p 3051",
    env: {
      DATABASE_URL: "file:./playwright.db",
      ADMIN_EMAILS: "moderator@example.org, reserved@example.org",
    },
    url: "http://127.0.0.1:3051",
    timeout: 120000,
  },
});

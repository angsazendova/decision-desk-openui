import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  timeout: 260_000,
  workers: 1,
  use: {
    baseURL: process.env.APP_URL || "http://127.0.0.1:5173",
    viewport: { width: 1440, height: 1040 },
    launchOptions: { executablePath: process.env.CHROME_EXECUTABLE },
  },
});

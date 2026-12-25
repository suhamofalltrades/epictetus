import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: { launchOptions: { executablePath: process.env.CHROME_BIN } },
  webServer: {
    command: "python -m http.server 1420 --bind 127.0.0.1 --directory dist",
    url: "http://127.0.0.1:1420",
  },
});

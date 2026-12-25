import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

const url = process.env.E2E_DATABASE_URL;
if (!url) throw new Error("Define E2E_DATABASE_URL con una base exclusiva para pruebas.");
if (url === process.env.DATABASE_URL) throw new Error("E2E_DATABASE_URL no puede ser la base de trabajo.");

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  retries: 0,
  reporter: "list",
  use: { baseURL: "http://localhost:3100", locale: "es", actionTimeout: 10_000 },
  projects: [
    { name: "escritorio", testIgnore: "site.spec.ts", use: { ...devices["Desktop Chrome"] } },
    // Cambia el logo y las páginas de todo el sitio: a la vez que las demás, les quitaría recursos a medio cargar.
    { name: "sitio", testMatch: "site.spec.ts", dependencies: ["escritorio"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npx tsx e2e/prepare.ts && npx next start -p 3100",
    url: "http://localhost:3100/robots.txt",
    // Las pruebas en paralelo comparten cuentas de ejemplo: necesitan más sesiones que una persona real.
    env: { MAX_DEVICES: "8", DATABASE_URL: url, APP_URL: "http://localhost:3100", AUTH_SECRET: "solo-para-pruebas-locales-0123456789", MAIL_DIR: "test-results/mail", STORAGE_DIR: "test-results/storage", PAYMENT_WEBHOOK_SECRET: "firma-solo-para-pruebas-0123456789" },
    reuseExistingServer: false,
  },
});

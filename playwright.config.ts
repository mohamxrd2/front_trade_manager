import { defineConfig, devices } from '@playwright/test'

/**
 * Tests navigateur (e2e/*.spec.ts). Front et API locaux déjà lancés :
 *   npx next build && npx next start -p 3000   (+ backend sur :8000)
 *   E2E_EMAIL=… E2E_PASSWORD=… npx playwright test
 * Identifiants d'un compte de test LOCAL, passés par l'environnement — jamais
 * dans le dépôt. Vitest ignore ces fichiers (*.spec.ts, voir vitest.config.ts).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  // Un second essai pour un test en échec (campagnes locales, décidé le 2026-12-10) :
  // réussi au 2e essai = « flaky » (signalé, ne bloque pas le push) ; deux échecs = bloquant.
  retries: 1,
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    storageState: 'e2e/.auth/state.json',
    locale: 'fr-FR',
    // Trace gardée pour tout test en échec (étapes, DOM, réseau) : un échec
    // rare reste analysable (npx playwright show-trace test-results/…/trace.zip).
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
})

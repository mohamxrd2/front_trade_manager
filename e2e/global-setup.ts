import { chromium, type FullConfig } from '@playwright/test'
import { mkdirSync } from 'node:fs'

/** Connexion une seule fois (limite de 8 connexions/min) ; la session sert aux 3 navigateurs. */
export default async function globalSetup(config: FullConfig) {
  const email = process.env.E2E_EMAIL
  const password = process.env.E2E_PASSWORD
  if (!email || !password) throw new Error('E2E_EMAIL et E2E_PASSWORD requis (compte de test local)')
  const baseURL = config.projects[0].use.baseURL ?? 'http://localhost:3000'
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await page.goto(`${baseURL}/login`)
  await page.fill('#login-identifier-desktop', email)
  await page.fill('#login-password-desktop', password)
  await page.locator('#login-password-desktop').press('Enter')
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 })
  mkdirSync('e2e/.auth', { recursive: true })
  await page.context().storageState({ path: 'e2e/.auth/state.json' })
  await browser.close()
}

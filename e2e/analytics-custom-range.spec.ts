import { expect, test } from '@playwright/test'

/**
 * Analyses (téléphone), « Dates » : la période personnalisée envoie toujours
 * ses dates au résumé (avant : /analytics/summary?period=custom sans from/to,
 * refusé en 422, et la page gardait les chiffres de la période précédente).
 * Si le résumé échoue quand même, la page affiche l'erreur, pas d'anciens chiffres.
 */
test.use({ viewport: { width: 390, height: 844 } })

test('« Dates » : le résumé reçoit from et to, sans erreur', async ({ page }) => {
  await page.goto('/analytics')
  await expect(page.getByText('Chiffre d’affaires').filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 })
  const summary = page.waitForResponse((r) => r.url().includes('/api/analytics/summary') && r.url().includes('period=custom'))
  await page.getByRole('button', { name: 'Choisir des dates' }).click()
  const response = await summary
  const url = new URL(response.url())
  expect(url.searchParams.get('from')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(url.searchParams.get('to')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(response.status()).toBe(200)
  await expect(page.getByText('Période invalide')).toHaveCount(0)
})

test('résumé en erreur : message affiché, aucun chiffre gardé', async ({ page }) => {
  await page.goto('/analytics')
  await expect(page.getByText('Chiffre d’affaires').filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 })
  await page.route(/\/api\/analytics\/summary/, (route) =>
    route.fulfill({ status: 422, contentType: 'application/json', body: '{"success":false,"message":"refusé"}' }),
  )
  await page.getByRole('button', { name: 'Choisir des dates' }).click()
  await expect(page.getByText('Période invalide').filter({ visible: true })).toBeVisible()
  await expect(page.getByText('Chiffre d’affaires').filter({ visible: true })).toHaveCount(0)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('apports : jamais dans « Opérations de la période »', async ({ page }) => {
  await page.route(/\/api\/analytics\/transactions/, async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    body.data.transactions.unshift({ id: 'apport-test', name: 'Apport test e2e', type: 'apport', amount: 150000, quantity: null, created_at: new Date().toISOString() })
    await route.fulfill({ response, json: body })
  })
  const transactions = page.waitForResponse((r) => r.url().includes('/api/analytics/transactions'))
  await page.goto('/analytics')
  await transactions
  // Liste chargée (compteur d'opérations affiché), puis vérification.
  await expect(page.getByText(/\d+ opérations?/).filter({ visible: true }).first()).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Apport test e2e')).toHaveCount(0)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

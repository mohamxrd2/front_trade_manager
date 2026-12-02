import { expect, test } from '@playwright/test'

/**
 * Factures (téléphone) : si la liste ne peut pas être chargée (serveur en
 * erreur), la page affiche son état d'erreur avec « Réessayer » — pas
 * « Aucune facture pour l'instant ».
 */
test.use({ viewport: { width: 390, height: 844 } })

test('erreur de chargement : message et « Réessayer »', async ({ page }) => {
  let fail = true
  await page.route(/\/api\/invoices(\?|$)/, (route) =>
    fail && route.request().method() === 'GET'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      : route.continue(),
  )
  await page.goto('/invoices')
  await expect(page.getByText('Impossible de charger les factures.').filter({ visible: true })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/Aucune facture pour l.instant/).filter({ visible: true })).toHaveCount(0)
  fail = false
  await page.getByRole('button', { name: 'Réessayer' }).filter({ visible: true }).click()
  await expect(page.getByText('INV-2026-00001').filter({ visible: true }).first()).toBeVisible()
})

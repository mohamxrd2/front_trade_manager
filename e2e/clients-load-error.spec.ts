import { expect, test } from '@playwright/test'

/**
 * Clients : si la liste ne peut pas être chargée (serveur en erreur), la page
 * affiche son état d'erreur avec « Réessayer » — pas « Aucun client pour
 * l'instant », qui laissait croire que la liste était vide.
 */
test.use({ viewport: { width: 390, height: 844 } })

test('erreur de chargement : message et « Réessayer »', async ({ page }) => {
  let fail = true
  await page.route(/\/api\/clients(\?|$)/, (route) =>
    fail && route.request().method() === 'GET'
      ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"boom"}' })
      : route.continue(),
  )
  await page.goto('/clients')
  await expect(page.getByText('Impossible de charger les clients.').filter({ visible: true })).toBeVisible()
  await expect(page.getByText('Aucun client pour l’instant').or(page.getByText("Aucun client pour l'instant")).filter({ visible: true })).toHaveCount(0)
  fail = false
  await page.getByRole('button', { name: 'Réessayer' }).filter({ visible: true }).click()
  await expect(page.getByText('Awa Konaté').filter({ visible: true }).first()).toBeVisible()
})

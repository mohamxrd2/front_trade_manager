import { expect, test } from '@playwright/test'

/**
 * Encaissement d'une vente : la liste « Client » (sélecteur natif) propose les
 * clients dès l'ouverture, sans passer par la page Clients avant. Avant : la
 * liste n'était chargée qu'après un premier changement — impossible avec la
 * seule option « Client de passage ».
 */
test.use({ viewport: { width: 390, height: 844 } })

test('les clients sont proposés à l’encaissement', async ({ page }) => {
  await page.goto('/wallet/new?type=sale')
  await page.getByRole('button', { name: /Savon de Marseille/ }).first().click()
  await page.getByRole('button', { name: 'Encaisser' }).filter({ visible: true }).last().click()
  const select = page.locator('#checkout-client').filter({ visible: true })
  await expect(select.locator('option', { hasText: 'Awa Konaté' })).toHaveCount(1)
  await select.selectOption({ label: 'Awa Konaté' })
  await expect(select).not.toHaveValue('')
})

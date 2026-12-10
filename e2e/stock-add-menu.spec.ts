import { expect, test } from '@playwright/test'

/**
 * Stock (téléphone) : « Ajouter par code-barre » n'est plus dans les filtres ; il est dans
 * le menu du bouton +, à côté de « Nouvel article ».
 */
test.use({ viewport: { width: 390, height: 844 } })

test('le bouton + propose « Nouvel article » et « Ajouter par code-barre »', async ({ page }) => {
  await page.goto('/products')
  await expect(page.locator('[data-slot="waelly-filter-row"]').getByText('Ajouter par code-barre')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ajouter au stock' }).click()
  await expect(page.getByRole('menuitem', { name: 'Nouvel article' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Ajouter par code-barre' })).toBeVisible()
  await page.getByRole('menuitem', { name: 'Nouvel article' }).click()
  await expect(page).toHaveURL(/\/products\/new/)
})

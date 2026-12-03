import { expect, test } from '@playwright/test'

/**
 * Nouvelle facture sur téléphone : ajouter une ligne ne doit pas élargir la
 * page. Le libellé « sr-only » de la colonne d'actions (position absolue)
 * sortait de la boîte défilante du tableau : la page passait à 453 px de
 * large et le navigateur mobile dézoomait (pied « Brouillon / Envoyer »
 * poussé hors de l'écran).
 */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('une ligne ajoutée ne fait pas déborder la page', async ({ page }) => {
  await page.goto('/invoices/new')
  await page.getByRole('button', { name: 'Depuis le stock' }).filter({ visible: true }).first().click()
  await page.getByRole('button', { name: /Savon de Marseille/ }).filter({ visible: true }).first().click()
  await expect(page.locator('table').filter({ visible: true })).toBeVisible()
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }))
  expect(scrollWidth).toBeLessThanOrEqual(390)
  expect(innerWidth).toBe(390)
  await expect(page.getByRole('button', { name: 'Envoyer' }).filter({ visible: true }).last()).toBeInViewport()
})

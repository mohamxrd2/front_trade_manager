import { expect, test } from '@playwright/test'

/**
 * Fenêtres (Dialog) sur téléphone : le contenu ne dépasse jamais de la fenêtre.
 * Avant : « Modifier l'article » (champ code-barre + Générer) s'étalait jusqu'à
 * 449 px (Chromium) / 473 px (WebKit), bouton Enregistrer coupé.
 */
for (const width of [320, 390]) {
  test(`${width} px : « Modifier l'article » tient dans la fenêtre`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/products')
    // Un article simple sans code-barre : le bouton « Générer » est affiché.
    await page.getByText('Savon de Marseille 400 g').first().click()
    await page.getByRole('button', { name: "Modifier l'article" }).first().click()
    const dialog = page.locator('[data-slot="dialog-content"]')
    await expect(dialog).toBeVisible()
    const { box, content } = await dialog.evaluate((el) => {
      let max = 0
      for (const c of el.querySelectorAll('*')) max = Math.max(max, c.getBoundingClientRect().right)
      return { box: el.getBoundingClientRect().right, content: max }
    })
    expect(content).toBeLessThanOrEqual(box)
    await expect(dialog.getByRole('button', { name: 'Enregistrer' })).toBeInViewport({ ratio: 1 })
  })
}

import { expect, test } from '@playwright/test'

/**
 * Analyses (téléphone), « Évolution par moyen de paiement » :
 * - un moyen masqué reste dans la légende (estompé) et se réaffiche au toucher
 *   (avant : il disparaissait de la légende, impossible à réafficher) ;
 * - la bulle d'une barre reste dans la partie visible du graphique, qui défile
 *   horizontalement (avant : coupée au bord droit).
 */
test.use({ viewport: { width: 390, height: 844 } })

const chart = (page: import('@playwright/test').Page) => page.locator('.recharts-wrapper:has(.recharts-bar)').filter({ visible: true }).first()

test('légende : un moyen masqué reste affiché, estompé, et se réaffiche', async ({ page }) => {
  await page.goto('/analytics')
  const legend = chart(page).locator('.recharts-legend-item', { hasText: 'Espèces' })
  await legend.scrollIntoViewIfNeeded()
  const bars = chart(page).locator('.recharts-bar')
  const before = await bars.count()
  await legend.click()
  await expect(legend).toHaveCount(1)
  await expect(legend).toHaveClass(/inactive/)
  await expect(bars).toHaveCount(before - 1)
  await legend.click()
  await expect(legend).not.toHaveClass(/inactive/)
  await expect(bars).toHaveCount(before)
})

test('bulle d’une barre : entièrement dans la partie visible', async ({ page }) => {
  await page.goto('/analytics')
  const wrapper = chart(page)
  await wrapper.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  // Barres dessinées après le chargement des données (et l'animation de recharts) :
  // attendre la première avant de mesurer (machine lente : liste vide sinon).
  await expect(wrapper.locator('.recharts-bar-rectangle path').first()).toBeVisible()
  const pt = await wrapper.evaluate((el) => {
    const bars = [...el.querySelectorAll('.recharts-bar-rectangle path')].map((b) => b.getBoundingClientRect())
    const top = bars.reduce((a, b) => (b.height > a.height ? b : a))
    return { x: top.x + top.width / 2, y: top.y + top.height / 2 }
  })
  await page.mouse.move(pt.x, pt.y)
  const tooltip = wrapper.locator('.recharts-tooltip-wrapper')
  await expect(tooltip).toBeVisible()
  // La bulle glisse vers sa place (transition recharts de 400 ms) : mesure une fois arrivée.
  await page.waitForTimeout(700)
  const [tip, box] = await Promise.all([
    tooltip.boundingBox(),
    page.locator('[data-chart-scroll]').filter({ visible: true }).first().boundingBox(),
  ])
  expect(tip && box).toBeTruthy()
  expect(tip!.x).toBeGreaterThanOrEqual(box!.x - 1)
  expect(tip!.x + tip!.width).toBeLessThanOrEqual(box!.x + box!.width + 1)
})

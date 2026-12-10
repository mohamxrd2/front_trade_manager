import { expect, test } from '@playwright/test'

/**
 * Filtres du Stock et du Portefeuille sur téléphone : une seule ligne, défilable
 * horizontalement, sans débordement de la page (320 et 390 px).
 */
for (const width of [320, 390]) {
  for (const path of ['/products', '/wallet']) {
    test(`${path} : filtres sur une ligne à ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(path)
      const row = page.locator('[data-slot="waelly-filter-row"]').first()
      await expect(row).toBeVisible()
      const tops = await row.locator('[data-slot="waelly-filter-chips"] > button').evaluateAll((els) =>
        els.map((e) => Math.round(e.getBoundingClientRect().top))
      )
      expect(tops.length).toBeGreaterThan(1)
      expect(new Set(tops).size).toBe(1)
      const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(pageOverflow).toBeLessThanOrEqual(0)
    })
  }
}

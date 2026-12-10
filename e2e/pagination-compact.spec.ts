import { expect, test } from '@playwright/test'

/**
 * Pied de page du Portefeuille sur téléphone : la pagination tient sur UNE ligne
 * (version compacte « ‹ 1 / 119 › »), à 320 et 390 px. Liste simulée : rien n'est
 * écrit dans la base.
 */
const line = (i: number) => ({
  id: `t${i}`,
  operation_id: `op${i}`,
  type: 'expense',
  name: `Dépense ${i}`,
  amount: 1000,
  created_at: new Date().toISOString(),
})

for (const width of [320, 390]) {
  test(`pagination compacte sur une ligne à ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.route('**/api/transactions?**', (route) =>
      route.fulfill({
        json: {
          success: true,
          message: '',
          data: Array.from({ length: 10 }, (_, i) => line(i)),
          meta: { total: 1184, page: 1, per_page: 10, total_pages: 119 },
        },
      })
    )
    await page.goto('/wallet')
    const compact = page.locator('[data-slot="waelly-pagination-compact"]').first()
    await expect(compact).toBeVisible()
    await expect(compact).toContainText('119')
    // Une seule ligne : flèches et « page / total » centrés sur le même axe horizontal.
    const centers = await compact.locator(':scope > *').evaluateAll((els) =>
      els.map((e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 })
    )
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThanOrEqual(1)
    const box = await compact.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width)
  })
}

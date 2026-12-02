import { expect, test } from '@playwright/test'

/**
 * Poignée des tiroirs (vaul) : la feuille de style injectée par vaul
 * ([data-vaul-handle] { width: 32px; background: #e2e2e4 }) écrasait
 * `w-10 bg-line-strong` — poignée gris clair même en thème sombre.
 */
test.use({ viewport: { width: 390, height: 844 } })

for (const theme of ['light', 'dark'] as const) {
  test(`poignée du tiroir : w-10 et bg-line-strong (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('theme', t), theme)
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('/wallet')
    await page.getByRole('button', { name: 'Filtrer', exact: true }).first().click()
    const handle = page.locator('[data-vaul-handle]')
    await expect(handle).toBeVisible()
    const { width, background, lineStrong } = await handle.evaluate((el) => {
      const probe = document.createElement('div')
      probe.className = 'bg-line-strong'
      document.body.appendChild(probe)
      const lineStrong = getComputedStyle(probe).backgroundColor
      probe.remove()
      const s = getComputedStyle(el)
      return { width: s.width, background: s.backgroundColor, lineStrong }
    })
    expect(width).toBe('40px')
    expect(background).toBe(lineStrong)
  })
}

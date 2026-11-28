import { expect, test } from '@playwright/test'

/**
 * Plus Jakarta Sans doit être la police de TOUT le site. Régression : la
 * variable next/font (--font-jakarta) était posée sur <body> alors que la
 * police par défaut de Tailwind se calcule sur <html> → tout s'affichait
 * dans la police du système (SF Pro, Roboto, Segoe UI).
 */
for (const path of ['/login', '/signup', '/dashboard']) {
  test(`police Plus Jakarta Sans appliquée et chargée (${path})`, async ({ page }) => {
    await page.goto(path)
    const heading = page.locator('h1:visible, h2:visible').first()
    await expect(heading).toBeVisible()
    const text = await heading.evaluate((h) => getComputedStyle(h).fontFamily)
    const info = await page.evaluate(async () => {
      await document.fonts.ready
      return {
        html: getComputedStyle(document.documentElement).fontFamily,
        loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
      }
    })
    expect(info.html).toContain('Plus Jakarta Sans')
    expect(text).toContain('Plus Jakarta Sans')
    expect(info.loaded.some((f) => f.includes('Plus Jakarta Sans'))).toBe(true)
  })
}

test('police mono (Geist Mono) appliquée sur font-mono', async ({ page }) => {
  await page.goto('/login')
  const family = await page.evaluate(() => {
    const el = document.createElement('span')
    el.className = 'font-mono'
    el.textContent = '0123'
    document.body.appendChild(el)
    return getComputedStyle(el).fontFamily
  })
  expect(family).toContain('Geist Mono')
})

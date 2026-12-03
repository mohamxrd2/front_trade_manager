import { expect, test } from '@playwright/test'

/**
 * Envoi d'image sur téléphone étroit (320 px) : avec une grande vignette (logo
 * de la page « Complétez votre profil entreprise »), la colonne des boutons
 * passe sous la vignette au lieu de déborder de la carte.
 */
test.describe('téléphone étroit (320 px)', () => {
  test.use({ viewport: { width: 320, height: 700 } })

  test('les boutons restent dans la carte (colonne passée sous la vignette)', async ({ page }) => {
    await page.route('**/api/company/onboarding-status', (route) =>
      route.fulfill({ json: { success: true, needs_onboarding: true, missing_fields: ['logo', 'email'] } }),
    )
    await page.goto('/company/onboarding')
    const button = page.getByRole('button', { name: /Prendre une photo/ }).filter({ visible: true }).first()
    await expect(button).toBeVisible()
    const { overflow } = await page.evaluate(() => {
      const card = document.querySelector('form')!.parentElement!.getBoundingClientRect()
      const buttons = [...document.querySelectorAll('form button')].map((b) => b.getBoundingClientRect())
      return { overflow: buttons.filter((r) => r.width > 0 && (r.right > card.right + 0.5 || r.left < card.left - 0.5)).length }
    })
    expect(overflow).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  })
})

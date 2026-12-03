import { expect, test } from '@playwright/test'

/**
 * Envoi d'image (téléphone) : quand le libellé d'un bouton passe sur
 * deux lignes (« Prendre une photo », « Choisir dans la galerie »), l'icône
 * garde sa taille (16 px) au lieu d'être écrasée par le texte.
 */
test.use({ viewport: { width: 390, height: 844 } })

test('icônes des boutons d’envoi d’image jamais écrasées', async ({ page }) => {
  // Page « Complétez votre profil entreprise » (vignette size-28 : les libellés passent sur deux lignes).
  await page.route('**/api/company/onboarding-status', (route) =>
    route.fulfill({ json: { success: true, needs_onboarding: true, missing_fields: ['logo', 'email'] } }),
  )
  await page.goto('/company/onboarding')
  const button = page.getByRole('button', { name: /Prendre une photo/ }).filter({ visible: true }).first()
  await expect(button).toBeVisible()
  const sizes = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((b) => /Prendre une photo|Choisir dans la galerie/.test(b.textContent ?? '') && b.getBoundingClientRect().width > 0)
      .map((b) => {
        const r = b.querySelector('svg')!.getBoundingClientRect()
        return { text: b.textContent?.trim(), w: Math.round(r.width), h: Math.round(r.height), lines: Math.round(b.getBoundingClientRect().height) }
      }),
  )
  test.info().annotations.push({ type: 'tailles', description: JSON.stringify(sizes) })
  for (const s of sizes) expect(s, JSON.stringify(s)).toMatchObject({ w: 16, h: 16 })
})

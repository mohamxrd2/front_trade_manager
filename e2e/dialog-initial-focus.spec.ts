import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Croix des fenêtres (Dialog) et feuilles (Sheet) : Radix leur donne le focus
 * à l'ouverture quand rien d'autre n'est focalisable. Le contour ne doit
 * apparaître qu'en navigation au clavier (focus-visible), jamais après une
 * ouverture au toucher ou à la souris — avant : anneau violet sur la croix de
 * « Appareils connectés » (liste encore en chargement à l'ouverture).
 */
test.use({ viewport: { width: 390, height: 844 } })

async function ring(close: Locator) {
  await expect(close).toBeFocused()
  return close.evaluate((el) => getComputedStyle(el).boxShadow)
}

async function mockDevicesSlow(page: Page) {
  // Liste lente : la croix est le seul élément focalisable à l'ouverture.
  await page.route('**/api/auth/devices**', async (route) => {
    await new Promise((r) => setTimeout(r, 400))
    await route.fulfill({ json: { success: true, data: [] } })
  })
}

test('feuille ouverte au toucher / à la souris : aucun contour sur la croix', async ({ page }) => {
  await mockDevicesSlow(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: /Appareils connectés/ }).click()
  const close = page.locator('[data-slot="sheet-content"]').getByRole('button', { name: 'Fermer' })
  expect(await ring(close)).toBe('none')
})

test('feuille ouverte au clavier : le contour reste sur la croix (accessibilité)', async ({ page }) => {
  await mockDevicesSlow(page)
  await page.goto('/settings')
  await page.getByRole('button', { name: /Appareils connectés/ }).focus()
  await page.keyboard.press('Enter')
  const close = page.locator('[data-slot="sheet-content"]').getByRole('button', { name: 'Fermer' })
  expect(await ring(close)).not.toBe('none')
})

test('fenêtre (Dialog) : croix sans contour au clic, avec contour au clavier', async ({ page, browserName }) => {
  // WebKit (comme Safari) ne passe de bouton en bouton qu'avec Alt+Tab.
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.goto('/products')
  await page.getByText('Savon de Marseille 400 g').first().click()
  await page.getByRole('button', { name: "Modifier l'article" }).first().click()
  const dialog = page.locator('[data-slot="dialog-content"]')
  await expect(dialog).toBeVisible()
  const close = dialog.locator('[data-slot="dialog-close"]').last()
  await close.focus() // focus par script après un clic : pas de focus-visible
  expect(await close.evaluate((el) => getComputedStyle(el).boxShadow)).toBe('none')
  await page.keyboard.press(`Shift+${tab}`)
  await page.keyboard.press(tab)
  await expect(close).toBeFocused()
  expect(await close.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe('none')
})

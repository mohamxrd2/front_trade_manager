import { expect, test, type Page } from '@playwright/test'

/**
 * Menu latéral (≥ 1024 px de large) aux tailles de PC Windows : il était
 * coupé après « Notifications » quand la fenêtre est basse (mise à l'échelle
 * 125/150 %, fenêtre réduite) — le dernier lien et la déconnexion étaient
 * inaccessibles. Tailles d'écran + hauteurs réelles de fenêtre (écran moins
 * onglets, barre d'adresse et barre des tâches) + zoom navigateur.
 */
const SIZES: [number, number][] = [
  [1366, 768], [1280, 720], [1536, 864], [1440, 900], [1280, 600],
  [1366, 641], [1280, 593], [1536, 737],
]
const SCALES = [1, 1.25, 1.5]
// Zoom navigateur (Ctrl +) sur une fenêtre 1366×641 : la page voit une
// fenêtre plus petite en px CSS, rendue avec plus de pixels physiques.
const ZOOMS = [1.1, 1.25, 1.5, 2]

const sidebar = (page: Page) => page.locator('[data-slot="waelly-glass-sidebar"]')

async function expectReachable(page: Page) {
  const aside = sidebar(page)
  await expect(aside).toBeVisible()
  const lastLink = aside.locator('nav a').last()
  const logout = aside.getByRole('button', { name: 'Se déconnecter' })

  // Atteignables : défilement de la barre si besoin, puis clic réel
  // (Playwright vérifie que rien ne les recouvre).
  await logout.scrollIntoViewIfNeeded()
  await expect(logout).toBeInViewport({ ratio: 1 })
  await logout.click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(page.getByRole('alertdialog')).toBeHidden()

  await lastLink.scrollIntoViewIfNeeded()
  await expect(lastLink).toBeInViewport({ ratio: 1 })
  const href = await lastLink.getAttribute('href')
  await lastLink.click()
  await page.waitForURL((u) => u.pathname === href)

  // Lien actif (le dernier) visible sans action après la navigation.
  await expect(aside.locator('nav a[aria-current="page"]')).toBeInViewport({ ratio: 1 })

  // Aucun débordement horizontal de la page.
  const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflowX).toBeLessThanOrEqual(0)
}

for (const [width, height] of SIZES) {
  for (const scale of SCALES) {
    test.describe(`${width}×${height} @${scale}`, () => {
      test.use({ viewport: { width, height }, deviceScaleFactor: scale })
      test('dernier lien et déconnexion atteignables et cliquables', async ({ page }) => {
        await page.goto('/dashboard')
        await expectReachable(page)
      })
    })
  }
}

for (const zoom of ZOOMS) {
  const width = Math.round(1366 / zoom)
  const height = Math.round(641 / zoom)
  test.describe(`zoom ${Math.round(zoom * 100)} % (1366×641 → ${width}×${height})`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: zoom })
    test('menu latéral atteignable, ou barre du bas sous 1024 px', async ({ page }) => {
      await page.goto('/dashboard')
      if (width >= 1024) {
        await expectReachable(page)
      } else {
        // Sous lg : pas de menu latéral, la barre d'onglets du bas le remplace.
        await expect(sidebar(page)).toBeHidden()
        await expect(page.getByRole('navigation', { name: 'Navigation principale' }).filter({ visible: true }).first()).toBeVisible()
        const overflowX = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflowX).toBeLessThanOrEqual(0)
      }
    })
  })
}

test.describe('passage barre du bas → menu latéral (1023 → 1024 px)', () => {
  test.use({ viewport: { width: 1023, height: 641 } })
  test('le menu apparaît et reste utilisable', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(sidebar(page)).toBeHidden()
    await page.setViewportSize({ width: 1024, height: 641 })
    await expectReachable(page)
  })
})

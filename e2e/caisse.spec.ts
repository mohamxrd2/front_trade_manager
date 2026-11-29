import { expect, test, type Page } from '@playwright/test'

/**
 * Caisse (fix/caisse-web) :
 * - verre : `backdrop-filter` réellement appliqué sur la barre d'onglets
 *   (avant : seul `-webkit-backdrop-filter` restait dans le CSS compilé,
 *   ignoré par Chrome — la barre n'était pas floutée sur Android ni sur PC) ;
 * - choix de variante : UNE seule fenêtre (feuille du bas sur téléphone,
 *   fenêtre centrée sur ordinateur) ;
 * - écran de succès : « Nouvelle vente » à 56 px, Imprimer/Partager à 48 px.
 * La vente est simulée dans le navigateur (POST /api/operations) : rien
 * n'est écrit dans la base locale.
 */
const PHONE = { width: 390, height: 844 }
const DESKTOP = { width: 1440, height: 900 }

const FAKE_SALE = {
  success: true,
  data: {
    id: 'e2e-0000-0000-0000-000000000001',
    type: 'sale',
    code: 'V-261129-9999',
    payment_method: 'especes',
    total_amount: '1500.00',
    amount_received: '5000.00',
    change_given: '3500.00',
    client_id: null,
    client: null,
    invoice_id: null,
    note: null,
    occurred_at: '2026-11-29T10:15:00.000000Z',
    created_at: '2026-11-29T10:15:00.000000Z',
    author_name: 'E2E',
    created_by: null,
    transactions: [
      { id: 'e2e-line-1', article_id: null, variable_id: null, name: 'Article', quantity: 1, sale_price: '1500.00', amount: '1500.00', article: { name: 'Article' }, variation: null },
    ],
  },
}

async function openSale(page: Page) {
  await page.goto('/wallet/new?type=sale')
  await expect(page.getByRole('heading', { name: 'Nouvelle vente' })).toBeVisible()
  await expect(page.getByPlaceholder('Rechercher un article')).toBeVisible()
}

const variableArticle = (page: Page) => page.getByRole('button').filter({ hasText: /–/ }).filter({ hasNotText: 'Épuisé' }).first()
const simpleArticle = (page: Page) => page.getByRole('button').filter({ hasText: /en stock/ }).filter({ hasNotText: /–/ }).first()

test.describe('verre de la barre d’onglets', () => {
  test.use({ viewport: PHONE })

  test('le flou s’applique vraiment, y compris en défilant', async ({ page }) => {
    await page.goto('/dashboard')
    const bar = page.locator('nav.glass').first()
    await expect(bar).toBeVisible()
    const blur = () => bar.evaluate((el) => getComputedStyle(el).backdropFilter || (getComputedStyle(el) as unknown as Record<string, string>).webkitBackdropFilter)
    expect(await blur()).toContain('blur(22px)')
    await page.mouse.wheel(0, 900)
    await page.waitForTimeout(400)
    expect(await blur()).toContain('blur(22px)')
  })
})

test.describe('choix de variante', () => {
  test('téléphone : seule la feuille du bas s’ouvre', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await openSale(page)
    await variableArticle(page).click()
    await expect(page.locator('[data-slot="drawer-content"]')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(page.locator('[data-slot="dialog-content"]')).toHaveCount(0)
  })

  test('ordinateur : seule la fenêtre centrée s’ouvre', async ({ page }) => {
    await page.setViewportSize(DESKTOP)
    await openSale(page)
    await variableArticle(page).click()
    await expect(page.locator('[data-slot="dialog-content"]')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await expect(page.locator('[data-slot="drawer-content"]')).toHaveCount(0)
  })
})

test.describe('écran de succès', () => {
  test.use({ viewport: PHONE })

  test('« Nouvelle vente » fait 56 px, Imprimer et Partager 48 px', async ({ page }) => {
    await page.route('**/api/operations', (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(FAKE_SALE) })
        : route.continue(),
    )
    await openSale(page)
    await simpleArticle(page).click()
    await page.getByRole('button', { name: /^Encaisser$/ }).first().click()
    await page.getByRole('button', { name: /^Espèces$/ }).click()
    await page.getByRole('button', { name: /^Valider la vente/ }).click()
    await expect(page.getByRole('heading', { name: 'Vente enregistrée' })).toBeVisible()

    const height = async (name: RegExp) => (await page.getByRole('button', { name }).boundingBox())?.height
    expect(await height(/^Nouvelle vente$/)).toBe(56)
    expect(await height(/^Imprimer$/)).toBe(48)
    expect(await height(/^Partager$/)).toBe(48)
  })
})

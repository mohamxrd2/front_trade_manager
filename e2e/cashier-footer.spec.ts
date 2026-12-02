import { expect, test, type Locator, type Page } from '@playwright/test'

/**
 * Caissier sur téléphone : « Vente » est un onglet, la barre du bas reste
 * affichée sur /wallet/new. Les pieds fixes (« Enregistrer la dépense »,
 * « Encaisser ») se posent au-dessus d'elle — avant, elle les recouvrait.
 * Le profil caissier est simulé sur la session du compte de test (réponse
 * de /api/user réécrite : rôle et permissions du caissier du seed).
 */
test.use({ viewport: { width: 390, height: 844 } })

const CASHIER_PERMISSIONS = ['sales.create', 'sales.view_own', 'stock.view', 'clients.view', 'expenses.create']

async function asCashier(page: Page) {
  await page.route('**/api/user', async (route) => {
    const response = await route.fetch()
    const user = await response.json()
    await route.fulfill({ response, json: { ...user, is_owner: false, role: 'cashier', permissions: CASHIER_PERMISSIONS } })
  })
}

/** Le bouton est bien l'élément sous son propre centre (rien ne le recouvre). */
async function expectNotCovered(button: Locator) {
  await expect(button).toBeVisible()
  const onTop = await button.evaluate((el) => {
    const r = el.getBoundingClientRect()
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return hit !== null && (hit === el || el.contains(hit))
  })
  expect(onTop).toBe(true)
}

test('caissier : « Enregistrer la dépense » au-dessus de la barre d’onglets', async ({ page }) => {
  await asCashier(page)
  await page.goto('/wallet/new?type=expense')
  await expect(page.getByRole('link', { name: 'Mes opérations' })).toBeVisible()
  await expectNotCovered(page.getByRole('button', { name: 'Enregistrer la dépense' }).filter({ visible: true }).first())
})

test('caissier : « Encaisser » au-dessus de la barre d’onglets', async ({ page }) => {
  await asCashier(page)
  await page.goto('/wallet/new?type=sale')
  await page.getByRole('button', { name: /Savon de Marseille/ }).first().click()
  // Le pied fixe vient après le panier dans la page (qui a aussi son « Encaisser », hors écran).
  await expectNotCovered(page.getByRole('button', { name: 'Encaisser' }).filter({ visible: true }).last())
})

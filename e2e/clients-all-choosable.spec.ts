import { expect, test } from '@playwright/test'

/**
 * Listes de choix du client (nouvelle facture, encaissement) : tous les
 * clients, pas seulement les 20 premiers. /api/clients renvoie 20 clients
 * par page ; la liste passe par /api/clients/dropdown (non paginé).
 * 25 clients simulés sur les deux routes (la paginée n'en renvoie que 20).
 */
test.use({ viewport: { width: 390, height: 844 } })

const clients = Array.from({ length: 25 }, (_, i) => ({ id: `c${i}`, name: `Client ${String(i + 1).padStart(2, '0')}`, email: null, phone: null }))

test('nouvelle facture : les 25 clients sont proposés', async ({ page }) => {
  await page.route(/\/api\/clients\/dropdown$/, (route) => route.fulfill({ json: { success: true, data: clients } }))
  await page.route(/\/api\/clients(\?.*)?$/, (route) =>
    route.fulfill({ json: { success: true, data: { clients: clients.slice(0, 20), pagination: { total: 25, last_page: 2 } } } }),
  )
  await page.goto('/invoices/new')
  const select = page.locator('#invoice-client').filter({ visible: true })
  await expect(select.locator('option', { hasText: 'Client 25' })).toHaveCount(1)
})

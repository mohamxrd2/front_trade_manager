import { expect, test } from '@playwright/test'

/**
 * Notifications (téléphone) : toucher une notification ouvre le bon écran
 * (lien action_url) — « Vente à valider » → Ventes à valider ; « Nouvel
 * appareil connecté » → Paramètres, feuille « Appareils connectés » ouverte.
 * Liste et appareils simulés : rien n'est écrit dans la base.
 */
test.use({ viewport: { width: 390, height: 844 } })

const notification = (id: string, title: string, action_url: string, type = 'warning') => ({
  id,
  type,
  title,
  message: `${title} (test)`,
  read: false,
  action_url,
  created_at: new Date().toISOString(),
})

test.beforeEach(async ({ page }) => {
  await page.route('**/api/notifications?**', (route) =>
    route.fulfill({
      json: {
        success: true,
        message: '',
        data: {
          notifications: [
            notification('n1', 'Vente à valider', '/wallet/review'),
            notification('n2', 'Nouvel appareil connecté', '/settings?section=devices', 'info'),
          ],
          pagination: { current_page: 1, per_page: 20, total: 2, last_page: 1 },
          unread_count: 2,
        },
      },
    })
  )
  await page.route('**/api/notifications/*/read', (route) => route.fulfill({ json: { success: true } }))
  await page.route('**/api/auth/devices**', (route) => route.fulfill({ json: { success: true, data: [] } }))
})

test('« Vente à valider » ouvre Ventes à valider', async ({ page }) => {
  await page.goto('/notifications')
  await page.getByRole('button', { name: /Vente à valider/ }).click()
  await expect(page).toHaveURL(/\/wallet\/review/)
})

test('« Nouvel appareil connecté » ouvre la feuille Appareils connectés', async ({ page }) => {
  await page.goto('/notifications')
  await page.getByRole('button', { name: /Nouvel appareil connecté/ }).click()
  await expect(page).toHaveURL(/\/settings\?section=devices/)
  await expect(page.getByRole('dialog').getByText('Appareils connectés', { exact: true })).toBeVisible()
})

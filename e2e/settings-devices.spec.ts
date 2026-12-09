import { expect, test } from '@playwright/test'

/**
 * Paramètres › Appareils connectés (téléphone) : liste des appareils de l'app
 * (GET /api/auth/devices, simulé), nom en entier même avec « Cet appareil »,
 * et « Déconnecter » après confirmation (DELETE simulé) qui retire la ligne.
 * Rien n'est écrit dans la base.
 */
test.use({ viewport: { width: 390, height: 844 } })

const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()

test('appareils connectés : liste, nom entier, déconnexion confirmée', async ({ page }) => {
  let devices = [
    { id: '1', device_id: 'a', device_name: 'iPhone de Mariam', platform: 'ios', app_version: '1.0.0', last_used_at: minutesAgo(5), created_at: minutesAgo(9000), expires_at: null, is_current: true },
    { id: '2', device_id: 'b', device_name: 'Galaxy A14 (caisse)', platform: 'android', app_version: '1.0.0', last_used_at: minutesAgo(180), created_at: minutesAgo(9000), expires_at: null, is_current: false },
  ]
  const deleted: string[] = []
  await page.route('**/api/auth/devices**', async (route) => {
    const req = route.request()
    if (req.method() === 'DELETE') {
      const id = new URL(req.url()).pathname.split('/').pop()!
      deleted.push(id)
      devices = devices.filter((d) => d.id !== id)
      return route.fulfill({ json: { success: true, message: 'Appareil déconnecté' } })
    }
    return route.fulfill({ json: { success: true, data: devices } })
  })

  await page.goto('/settings')
  await page.getByRole('button', { name: /Appareils connectés/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('iPhone de Mariam', { exact: true })).toBeVisible()
  await expect(sheet.getByText('Cet appareil', { exact: true })).toBeVisible()
  await expect(sheet.getByText(/iPhone · version 1\.0\.0 · utilisé il y a 5 minutes/)).toBeVisible()

  // Nom jamais coupé : le texte tient dans sa boîte (pas de « … »).
  const name = sheet.getByText('iPhone de Mariam', { exact: true })
  const clipped = await name.evaluate((el) => el.scrollWidth > el.clientWidth)
  expect(clipped).toBe(false)

  await sheet.getByRole('button', { name: 'Déconnecter Galaxy A14 (caisse)' }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm.getByText(/Galaxy A14 \(caisse\) devra se reconnecter/)).toBeVisible()
  await confirm.getByRole('button', { name: 'Déconnecter', exact: true }).click()

  await expect(confirm).toBeHidden()
  await expect(page.getByText('Appareil déconnecté')).toBeVisible()
  await expect(sheet.getByText('Galaxy A14 (caisse)', { exact: true })).toBeHidden()
  expect(deleted).toEqual(['2'])
})

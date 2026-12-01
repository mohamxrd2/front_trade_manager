import { expect, test } from '@playwright/test'

/**
 * Téléphone : supprimer un article, archiver une variation (avant : seulement
 * à partir de 1024 px). Les DELETE sont interceptés : la base locale n'est
 * pas modifiée ; on vérifie la requête envoyée et le parcours.
 */
test.use({ viewport: { width: 390, height: 844 } })

test('supprimer un article depuis « Modifier l’article »', async ({ page }) => {
  const deleted: string[] = []
  await page.route('**/api/articles/*', (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    deleted.push(new URL(route.request().url()).pathname)
    return route.fulfill({ json: { success: true, message: 'ok' } })
  })
  await page.goto('/products')
  await page.getByText('Savon de Marseille 400 g').first().click()
  await page.getByRole('button', { name: "Modifier l'article" }).first().click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm.getByText('Supprimer cet article ?')).toBeVisible()
  await confirm.getByRole('button', { name: 'Supprimer' }).click()
  await expect(page.getByText('Article supprimé')).toBeVisible()
  await page.waitForURL('**/products')
  expect(deleted).toHaveLength(1)
})

test('archiver une variation (avec stock : seconde confirmation)', async ({ page }) => {
  const calls: string[] = []
  await page.route('**/api/variations/*', (route) => {
    if (route.request().method() !== 'DELETE') return route.fallback()
    const url = new URL(route.request().url())
    calls.push(url.search)
    // 1er appel : la variation a du stock → 422 ; avec confirm=true → succès.
    return url.searchParams.get('confirm')
      ? route.fulfill({ json: { success: true, message: 'ok' } })
      : route.fulfill({ status: 422, json: { success: false, message: 'stock', remaining_quantity: 7 } })
  })
  await page.goto('/products')
  await page.getByText('T-shirt coton').first().click()
  await page.getByRole('button', { name: 'Archiver la variation' }).first().click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm.getByText('Archiver cette variation ?')).toBeVisible()
  await confirm.getByRole('button', { name: 'Archiver' }).click()
  await expect(confirm.getByText('Cette variation contient encore du stock')).toBeVisible()
  await confirm.getByRole('button', { name: "Confirmer l'archivage" }).click()
  await expect(page.getByText('Variation archivée')).toBeVisible()
  expect(calls).toEqual(['', '?confirm=true'])
})

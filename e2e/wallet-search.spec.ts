import { expect, test } from '@playwright/test'

/**
 * Recherche du Portefeuille (téléphone) : une seule croix « Effacer ».
 * Avant : la croix native de <input type="search"> (Chrome, Safari)
 * s'affichait en plus du bouton de la page, et réservait 14 px même champ vide.
 */
test.use({ viewport: { width: 390, height: 844 } })

test('une seule croix pour effacer la recherche', async ({ page, browserName }) => {
  await page.goto('/wallet')
  const input = page.locator('#wallet-search-mobile')
  await input.fill('riz')
  // La croix du champ (l'état vide, pendant le chargement, a aussi un bouton « Effacer la recherche »).
  const clear = page.getByRole('search').getByRole('button', { name: 'Effacer la recherche' })
  await expect(clear).toBeVisible()

  if (browserName === 'chromium') {
    // La croix native vit dans le shadow DOM interne : seul CDP la voit.
    // Masquée (display: none), elle n'a plus de boîte.
    const cdp = await page.context().newCDPSession(page)
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true })
    type Node = { nodeId: number; attributes?: string[]; children?: Node[]; shadowRoots?: Node[] }
    const find = (n: Node, pred: (n: Node) => boolean): Node | undefined => {
      if (pred(n)) return n
      for (const c of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) {
        const hit = find(c, pred)
        if (hit) return hit
      }
    }
    const hasAttr = (n: Node, name: string, value: string) =>
      (n.attributes ?? []).some((v, i, all) => i % 2 === 0 && v === name && all[i + 1] === value)
    const field = find(root as Node, (n) => hasAttr(n, 'id', 'wallet-search-mobile'))!
    const cancel = find(field, (n) => hasAttr(n, 'pseudo', '-webkit-search-cancel-button'))
    expect(cancel).toBeDefined()
    await expect(cdp.send('DOM.getBoxModel', { nodeId: cancel!.nodeId })).rejects.toThrow()
  }

  await clear.click()
  await expect(input).toHaveValue('')
})

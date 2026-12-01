import { expect, test, type Page } from '@playwright/test'

/**
 * Tuiles de chiffres (fix/kpi-overflow) : avec 999 999 999 FCFA partout,
 * aucun chiffre ne déborde de sa tuile ni de la page, à 320, 390 et 1440 px,
 * en clair et en sombre, montants visibles ou masqués. Texte d'abord réduit,
 * puis format court (« 1 Md ») avec le montant complet au survol / toucher.
 * Les réponses de l'API sont modifiées dans le navigateur : rien n'est écrit
 * dans la base locale.
 */
const BIG = 999999999
const MONEY = /(amount|total|balance|sale|expense|deposit|withdraw|wallet|revenue|profit|average|basket|entries|exits|benefit|margin|turnover|cash|spent|income|value)/i
const NOT_MONEY = /(count|quantity|qty|number|percent|pct|rate|ratio|_at$|^id$|_id$|days|stock|items|share)/i

function bigify(node: unknown, big: number, key = ''): unknown {
  if (Array.isArray(node)) return node.map((v) => bigify(v, big, key))
  if (node && typeof node === 'object') {
    // Pagination (« total » = nombre d'éléments) : jamais modifiée.
    const paginated = ['per_page', 'current_page', 'last_page'].some((k) => k in node)
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, paginated && k === 'total' ? v : bigify(v, big, k)]))
  }
  const numeric = typeof node === 'number' || (typeof node === 'string' && /^-?\d+(\.\d+)?$/.test(node))
  return numeric && MONEY.test(key) && !NOT_MONEY.test(key) && Number(node) !== 0 ? big : node
}

async function withBigAmounts(page: Page, { dark = false, hidden = false, big = BIG } = {}) {
  await page.addInitScript(([theme, masked]) => {
    localStorage.setItem('theme', theme)
    localStorage.setItem('waelly-amounts-hidden', masked ? '1' : '0')
  }, [dark ? 'dark' : 'light', hidden] as const)
  await page.route('**/api/**', async (route) => {
    try {
      const res = await route.fetch()
      let body: unknown
      try {
        body = (res.headers()['content-type'] ?? '').includes('json') ? JSON.parse(await res.text()) : undefined
      } catch {
        body = undefined // réponse vide (204) ou non JSON : telle quelle
      }
      await route.fulfill(body === undefined ? { response: res } : { response: res, json: bigify(body, big) })
    } catch {
      // Test terminé pendant la requête : rien à faire.
    }
  })
}

/** Chiffres qui dépassent de leur tuile, ou FitText qui rogne son contenu. */
async function overflowing(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const bad: string[] = []
    for (const f of document.querySelectorAll<HTMLElement>('[data-slot="fit-text"]')) {
      const inner = (f.firstElementChild as HTMLElement).getBoundingClientRect().width
      if (inner > f.getBoundingClientRect().width + 1) bad.push(`rogné : ${f.textContent?.trim()}`)
    }
    for (const tile of document.querySelectorAll<HTMLElement>('[data-slot="waelly-kpi-card"], [data-slot="waelly-hero-card"]')) {
      const box = tile.getBoundingClientRect()
      for (const el of tile.querySelectorAll<HTMLElement>('[data-slot="fit-text"]')) {
        const r = el.getBoundingClientRect()
        if (r.right > box.right + 1 || r.left < box.left - 1) bad.push(`hors tuile : ${el.textContent?.trim()}`)
      }
    }
    if (document.documentElement.scrollWidth > window.innerWidth + 1) bad.push('page plus large que l’écran')
    return bad
  })
}

for (const width of [320, 390, 1440]) {
  for (const dark of [false, true]) {
    for (const hidden of [false, true]) {
      test(`${width} px ${dark ? 'sombre' : 'clair'}${hidden ? ', montants masqués' : ''} : aucun chiffre ne déborde`, async ({ page }) => {
        test.slow()
        await page.setViewportSize({ width, height: width >= 1024 ? 900 : 844 })
        await withBigAmounts(page, { dark, hidden })
        for (const path of ['/dashboard', '/wallet', '/analytics']) {
          await page.goto(path)
          await expect(page.locator('[data-slot="fit-text"]:visible').first()).toBeVisible({ timeout: 20000 })
          await page.waitForTimeout(800)
          expect(await overflowing(page), path).toEqual([])
          if (hidden) {
            await expect(page.locator('[data-compact]')).toHaveCount(0)
            // Centres des donuts et prévision : jamais de chiffre quand l'œil est fermé.
            const revealed = await page.evaluate(() =>
              [...document.querySelectorAll<HTMLElement>('.recharts-responsive-container ~ div.rounded-full, .recharts-responsive-container + div')]
                .filter((e) => e.offsetParent !== null)
                .map((e) => (e.firstElementChild as HTMLElement | null)?.innerText ?? '')
                .concat([...document.querySelectorAll<HTMLElement>('span')].filter((e) => e.offsetParent !== null && e.innerText.startsWith('≈')).map((e) => e.innerText))
                .filter((txt) => /\d/.test(txt))
            )
            expect(revealed, path).toEqual([])
          }
        }
        await page.unrouteAll({ behavior: 'ignoreErrors' })
      })
    }
  }
}

test('format court (999 999 999 999 à 320 px) : le montant complet au toucher', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await withBigAmounts(page, { big: 999999999999 })
  await page.goto('/analytics')
  const compact = page.locator('[data-compact]:visible').first()
  await expect(compact).toBeVisible({ timeout: 20000 })
  await expect(compact).toHaveAttribute('title', /999\s999\s999/)
  await compact.click()
  await expect(page.locator('[data-slot="popover-content"]')).toContainText(/999\s999\s999/)
  expect(await overflowing(page)).toEqual([])
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('Portefeuille avec 999 999 999 pages : la page répond tout de suite (Safari gelait)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/**', async (route) => {
    try {
      const res = await route.fetch()
      let body: unknown
      try {
        body = (res.headers()['content-type'] ?? '').includes('json') ? JSON.parse(await res.text()) : undefined
      } catch {
        body = undefined
      }
      const walk = (n: unknown): unknown =>
        Array.isArray(n) ? n.map(walk) : n && typeof n === 'object' ? Object.fromEntries(Object.entries(n).map(([k, v]) => [k, k === 'total_pages' ? 999999999 : walk(v)])) : n
      await route.fulfill(body === undefined ? { response: res } : { response: res, json: walk(body) })
    } catch {
      // Test terminé pendant la requête.
    }
  })
  await page.goto('/wallet')
  await page.waitForTimeout(1500)
  const t0 = Date.now()
  await page.evaluate(() => 1)
  expect(Date.now() - t0).toBeLessThan(1000)
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

test('Stock, montants masqués : la valeur du stock suit l’œil', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await withBigAmounts(page, { hidden: true })
  await page.goto('/products')
  const tile = page.getByText('Valeur du stock').locator('..')
  await expect(tile).toContainText('••••••')
  await expect(tile).not.toContainText(/\d/)
  await expect(page.getByText(/articles · valeur/)).toContainText('••••••')
  await page.unrouteAll({ behavior: 'ignoreErrors' })
})

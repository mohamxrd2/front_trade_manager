import { expect, test, type Page } from '@playwright/test'

/**
 * Téléphone (320 et 390 px) : aucun bouton n'est recouvert par la barre
 * d'onglets du bas — ni un pied fixe, ni un bouton en fin de page qu'on ne
 * pourrait pas faire défiler au-dessus d'elle. Pour chaque rôle (propriétaire,
 * gérant, caissier, gestionnaire de stock, comptable) et chaque page qu'il
 * peut ouvrir : chaque bouton visible est amené au centre de l'écran (ou le
 * plus haut possible), puis on vérifie que c'est bien lui qui reçoit le
 * toucher en son centre.
 *
 * Les rôles sont simulés sur la session du compte de test : réponse de
 * /api/user réécrite avec les permissions par défaut du rôle
 * (back-end : App\Support\Permissions::defaultsForRole).
 */

const API = process.env.E2E_API_URL ?? 'http://localhost:8000'

const ALL = [
  'sales.create', 'sales.view_own', 'sales.view_all', 'sales.delete_own_recent', 'sales.delete_any',
  'expenses.create', 'expenses.view', 'deposits.manage', 'wallet.view_balance', 'analytics.view', 'dashboard.full',
  'stock.view', 'stock.edit', 'stock.restock', 'stock.costs', 'invoices.view', 'invoices.manage', 'clients.view',
  'clients.manage', 'team.manage', 'partners.view', 'settings.manage', 'exports.download',
]
const ROLES: Record<string, { owner: boolean; permissions: string[] }> = {
  owner: { owner: true, permissions: ALL },
  manager: { owner: false, permissions: ALL.filter((p) => p !== 'team.manage' && p !== 'settings.manage') },
  cashier: { owner: false, permissions: ['sales.create', 'sales.view_own', 'stock.view', 'clients.view', 'expenses.create'] },
  stock_manager: { owner: false, permissions: ['stock.view', 'stock.edit', 'stock.restock', 'stock.costs'] },
  accountant: {
    owner: false,
    permissions: ['stock.costs', 'wallet.view_balance', 'analytics.view', 'expenses.view', 'invoices.view', 'sales.view_all', 'exports.download'],
  },
}

const STATIC_PAGES = [
  '/dashboard', '/wallet', '/wallet/new?type=sale', '/wallet/new?type=expense', '/wallet/review', '/analytics',
  '/products', '/products/new', '/invoices', '/invoices/new', '/clients', '/team', '/team/new', '/notifications',
  '/settings', '/account',
]

async function asRole(page: Page, role: string) {
  const { owner, permissions } = ROLES[role]
  await page.route('**/api/user', async (route) => {
    const response = await route.fetch()
    const user = await response.json()
    await route.fulfill({ response, json: { ...user, is_owner: owner, role: owner ? null : role, permissions } })
  })
}

/** Premières fiches réelles (produit, facture, client, membre) pour les pages /…/[id]. */
async function detailPages(page: Page): Promise<string[]> {
  return page.evaluate(async (api) => {
    const get = async (path: string) => {
      const r = await fetch(`${api}/api${path}`, { credentials: 'include', headers: { Accept: 'application/json' } })
      return r.ok ? r.json() : null
    }
    const first = (body: unknown, key?: string): { id?: string } | undefined => {
      const data = (body as { data?: unknown } | null)?.data
      const list = key && data && !Array.isArray(data) ? (data as Record<string, unknown>)[key] : data
      return Array.isArray(list) ? list[0] : undefined
    }
    const pages: string[] = []
    const article = first(await get('/articles'))
    if (article?.id) pages.push(`/products/${article.id}`)
    const invoice = first(await get('/invoices?per_page=1'), 'invoices')
    if (invoice?.id) pages.push(`/invoices/${invoice.id}`)
    const client = first(await get('/clients'), 'clients') ?? first(await get('/clients'))
    if (client?.id) pages.push(`/clients/${client.id}`)
    const member = first(await get('/team'))
    if (member?.id) pages.push(`/team/${member.id}/edit`)
    return pages
  }, API)
}

/** Boutons recouverts (le centre du bouton touche autre chose), une fois amenés à l'écran. */
async function coveredButtons(page: Page): Promise<{ covered: string[]; checked: number }> {
  return page.evaluate(async () => {
    // La barre d'onglets : le <nav> visible fixé en bas de l'écran (pas le menu latéral, caché sur téléphone).
    const nav = [...document.querySelectorAll('nav')].find((n) => {
      const r = n.getBoundingClientRect()
      return getComputedStyle(n).position === 'fixed' && r.height > 0 && r.bottom > innerHeight - 160
    })
    const isVisible = (el: Element) => {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0
    }
    const buttons = [...document.querySelectorAll('button, a[data-slot="waelly-button"], [role="button"]')].filter(
      (el) =>
        isVisible(el) &&
        !(el as HTMLButtonElement).disabled &&
        !el.closest('nav') &&
        !el.closest('[role="dialog"], [role="alertdialog"], [data-sonner-toaster]') &&
        el.getAttribute('aria-hidden') !== 'true',
    )
    const out: string[] = []
    for (const el of buttons) {
      el.scrollIntoView({ block: 'center', inline: 'center' })
      await new Promise((r) => requestAnimationFrame(() => r(null)))
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2
      const y = r.top + r.height / 2
      if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) continue // hors champ horizontal (carrousel)
      const hit = document.elementFromPoint(x, y)
      if (hit && (hit === el || el.contains(hit))) continue
      // Seuls nous intéressent les boutons cachés par la barre d'onglets.
      if (nav && hit && (hit === nav || nav.contains(hit))) {
        const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60)
        out.push(`« ${label} » (y=${Math.round(y)})`)
      }
    }
    return { covered: out, checked: buttons.length }
  })
}

for (const width of [320, 390]) {
  for (const role of Object.keys(ROLES)) {
    test(`${role} à ${width} px : aucun bouton sous la barre d’onglets`, async ({ page }) => {
      test.setTimeout(240_000)
      await page.setViewportSize({ width, height: 844 })
      await asRole(page, role)
      await page.goto('/dashboard')
      const pages = [...STATIC_PAGES, ...(await detailPages(page))]
      const problems: string[] = []
      const visited: string[] = []
      for (const path of pages) {
        await page.goto(path)
        await page.waitForLoadState('networkidle').catch(() => {})
        await page.waitForFunction(() => !document.querySelector('#nprogress'), null, { timeout: 5000 }).catch(() => {})
        // Page refusée à ce rôle : la garde redirige ailleurs.
        if (new URL(page.url()).pathname !== path.split('?')[0]) continue
        const { covered, checked } = await coveredButtons(page)
        visited.push(`${path} (${checked})`)
        for (const c of covered) problems.push(`${path} : ${c}`)
      }
      test.info().annotations.push({ type: 'pages', description: visited.join(', ') })
      expect(visited.length, 'au moins une page vérifiée').toBeGreaterThan(0)
      expect(problems, problems.join('\n')).toEqual([])
    })
  }
}

test('témoin : un bouton fixé sous la barre d’onglets est bien signalé', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/dashboard')
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.evaluate(() => {
    const b = document.createElement('button')
    b.textContent = 'Témoin'
    b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:60px;z-index:30'
    document.body.appendChild(b)
  })
  const { covered } = await coveredButtons(page)
  expect(covered.some((c) => c.includes('Témoin'))).toBe(true)
})

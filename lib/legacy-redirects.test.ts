import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import nextConfig from '../next.config'
import { LEGACY_REDIRECTS } from './legacy-redirects'

const APP = path.resolve(__dirname, '../app')

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return pageFiles(full)
    return name === 'page.tsx' ? [full] : []
  })
}

/** Chemin d'URL d'un page.tsx : les groupes « (x) » ne comptent pas. */
function routeOf(file: string): string {
  const segments = path.relative(APP, path.dirname(file)).split(path.sep).filter((s) => s && !/^\(.*\)$/.test(s))
  return '/' + segments.join('/')
}

describe('redirections des anciennes URL', () => {
  // Régression : /collaborators et /my-sales appelaient redirect() dans leur
  // page.tsx ; sous le layout client (dashboard) la réponse 200 était déjà
  // partie, Next rejouait la redirection côté client et son Router plantait
  // (React #310) pour le propriétaire.
  it("aucune page n'appelle redirect() de next/navigation", () => {
    const offenders = pageFiles(APP).filter((f) =>
      /import\s*\{[^}]*\bredirect\b[^}]*\}\s*from\s*['"]next\/navigation['"]/.test(readFileSync(f, 'utf8'))
    )
    expect(offenders.map((f) => path.relative(APP, f))).toEqual([])
  })

  it('next.config.ts sert les redirections déclarées, vers des pages existantes', async () => {
    expect(await nextConfig.redirects?.()).toEqual(LEGACY_REDIRECTS)
    const routes = new Set(pageFiles(APP).map(routeOf))
    for (const r of LEGACY_REDIRECTS) {
      expect(routes.has(r.source), `${r.source} ne doit plus avoir de page`).toBe(false)
      expect(routes.has(r.destination), `${r.destination} doit exister`).toBe(true)
    }
  })

  it('redirige /collaborators vers /team et /my-sales vers /wallet', () => {
    expect(LEGACY_REDIRECTS.map((r) => [r.source, r.destination])).toEqual([
      ['/collaborators', '/team'],
      ['/my-sales', '/wallet'],
    ])
  })
})

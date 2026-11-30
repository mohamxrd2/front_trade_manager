import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import frTeam from '@/messages/fr/team.json'
import enTeam from '@/messages/en/team.json'
import { PERMISSION_CATALOG } from './catalog'

/**
 * fix/hide-cost-price — le prix d'achat (cost_price) n'est envoyé par l'API
 * qu'avec la permission stock.costs (caissier : non). Côté web :
 * - la permission est réglable dans « Personnaliser les permissions » ;
 * - aucun écran ne lit cost_price sans vérifier stock.costs (garde-fou pour
 *   les futurs écrans : aujourd'hui aucun écran ne l'affiche).
 */
function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : filesUnder(path)
    return /\.(tsx?|jsx?)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : []
  })
}

const label = (messages: unknown, key: string) =>
  key.split('.').slice(1).reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages)

describe('prix d’achat (stock.costs)', () => {
  test('la permission figure dans le catalogue (groupe stock), avec libellé et explication fr/en', () => {
    const def = PERMISSION_CATALOG.find((p) => p.key === 'stock.costs')
    expect(def?.group).toBe('stock')
    for (const messages of [frTeam, enTeam]) {
      expect(typeof label(messages, def!.labelKey)).toBe('string')
      expect(typeof label(messages, def!.descriptionKey)).toBe('string')
    }
  })

  test('chaque permission du catalogue a ses libellés fr et en', () => {
    for (const def of PERMISSION_CATALOG) {
      for (const messages of [frTeam, enTeam]) {
        expect(label(messages, def.labelKey), def.labelKey).toBeTypeOf('string')
        expect(label(messages, def.descriptionKey), def.descriptionKey).toBeTypeOf('string')
      }
    }
  })

  test('aucun écran ne lit cost_price sans vérifier stock.costs', () => {
    const offenders = ['app', 'components']
      .flatMap(filesUnder)
      .filter((file) => {
        const source = readFileSync(file, 'utf8')
        return source.includes('cost_price') && !source.includes("'stock.costs'")
      })
    expect(offenders).toEqual([])
  })
})

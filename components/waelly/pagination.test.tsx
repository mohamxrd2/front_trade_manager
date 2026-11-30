// @vitest-environment jsdom
import * as React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { translate } from '@/lib/i18n/translate'

vi.mock('@/lib/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, string | number>) => translate(key, 'fr', params), language: 'fr' }),
}))

import { Pagination, visiblePageNumbers } from './pagination'

afterEach(cleanup)

describe('Pagination', () => {
  test('pages affichées : 1, courante ±1, dernière — comme avant', () => {
    expect(visiblePageNumbers(1, 1)).toEqual([1])
    expect(visiblePageNumbers(1, 3)).toEqual([1, 2, 3])
    expect(visiblePageNumbers(5, 10)).toEqual([1, 4, 5, 6, 10])
    expect(visiblePageNumbers(10, 10)).toEqual([1, 9, 10])
    expect(visiblePageNumbers(2, 50)).toEqual([1, 2, 3, 50])
  })

  test('même résultat que l’ancien calcul (toutes les pages filtrées), sur 1 à 30 pages', () => {
    for (let count = 1; count <= 30; count++) {
      for (let page = 1; page <= count; page++) {
        const before = Array.from({ length: count }, (_, i) => i + 1).filter((p) => p === 1 || p === count || Math.abs(p - page) <= 1)
        expect(visiblePageNumbers(page, count)).toEqual(before)
      }
    }
  })

  test('999 999 999 pages : instantané (jamais une liste de toutes les pages)', () => {
    const t0 = performance.now()
    expect(visiblePageNumbers(500, 999999999)).toEqual([1, 499, 500, 501, 999999999])
    render(<Pagination page={1} pageCount={999999999} onPageChange={() => {}} />)
    expect(performance.now() - t0).toBeLessThan(200)
    expect(screen.getByText('999999999')).toBeTruthy()
  })

  test('valeurs incohérentes (page hors limites) : bornées, jamais d’erreur', () => {
    expect(visiblePageNumbers(0, 5)).toEqual([1, 2, 5])
    expect(visiblePageNumbers(99, 5)).toEqual([1, 4, 5])
  })
})

import { describe, expect, it } from 'vitest'

import { salesAndExpenses, summaryRange } from './period-range'

describe('summaryRange', () => {
  it('hors « custom » : aucune date', () => {
    expect(summaryRange('30', '', '', '2026-11-10', '2026-12-09')).toEqual({})
  })
  it('« custom » sans dates dans l’adresse : la plage affichée (jamais from/to vides)', () => {
    expect(summaryRange('custom', '', '', '2026-11-10', '2026-12-09')).toEqual({ from: '2026-11-10', to: '2026-12-09' })
  })
  it('« custom » avec dates : celles de l’adresse', () => {
    expect(summaryRange('custom', '2026-12-01', '2026-12-05', '2026-11-10', '2026-12-09')).toEqual({ from: '2026-12-01', to: '2026-12-05' })
  })
})

describe('salesAndExpenses', () => {
  it('écarte apports et retraits', () => {
    const txs = [{ type: 'sale' }, { type: 'expense' }, { type: 'apport' }, { type: 'retrait' }]
    expect(salesAndExpenses(txs).map((t) => t.type)).toEqual(['sale', 'expense'])
  })
})

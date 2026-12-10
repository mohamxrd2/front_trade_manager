import dayjs from 'dayjs'
import { describe, expect, test } from 'vitest'

import { dailySalesLast30Days, SALES_TREND_DAYS } from './sales-trend'

describe('dailySalesLast30Days', () => {
  const today = dayjs('2026-12-10T15:00:00')

  test('toujours 30 points, un par jour, 0 pour un jour sans vente', () => {
    const data = dailySalesLast30Days([], 'fr', today)
    expect(data).toHaveLength(SALES_TREND_DAYS)
    expect(data.every((d) => d.value === 0)).toBe(true)
    expect(data[0].label).toBe('11/11')
    expect(data[29].label).toBe('10/12')
  })

  test('additionne les ventes du même jour, ignore celles hors des 30 jours', () => {
    const data = dailySalesLast30Days(
      [
        { date: '2026-12-10', amount: 1000 },
        { date: '2026-12-10T09:00:00', amount: 500 },
        { date: '2026-12-01', amount: 200 },
        { date: '2026-11-01', amount: 9999 },
      ],
      'fr',
      today
    )
    expect(data[29].value).toBe(1500)
    expect(data.find((d) => d.label === '01/12')?.value).toBe(200)
    expect(data.reduce((s, d) => s + d.value, 0)).toBe(1700)
  })
})

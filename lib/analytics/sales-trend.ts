import dayjs from 'dayjs'

import { formatDate } from '@/lib/i18n/format'
import type { AppLanguage } from '@/lib/i18n/current-language'

// « Tendance des ventes » : TOUJOURS les 30 derniers jours, quelle que soit la
// période choisie — un point par jour, 0 pour un jour sans vente (l'app suit
// le même calcul). `language` pilote le format des libellés, jamais un
// dayjs.locale() global (voir lib/i18n/format.ts).
export const SALES_TREND_DAYS = 30

export function dailySalesLast30Days(
  points: { date: string; amount: number }[],
  language: AppLanguage,
  today: dayjs.Dayjs = dayjs()
): { label: string; value: number }[] {
  const byDay = new Map<string, number>()
  points.forEach((p) => {
    const key = dayjs(p.date).format('YYYY-MM-DD')
    byDay.set(key, (byDay.get(key) ?? 0) + p.amount)
  })
  return Array.from({ length: SALES_TREND_DAYS }, (_, i) => {
    const day = today.startOf('day').subtract(SALES_TREND_DAYS - 1 - i, 'day')
    return { label: formatDate(day.toDate(), language, 'DD/MM'), value: byDay.get(day.format('YYYY-MM-DD')) ?? 0 }
  })
}


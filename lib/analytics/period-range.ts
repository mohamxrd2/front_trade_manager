/**
 * Dates envoyées à /api/analytics/summary pour la période « custom » : celles
 * de l'adresse si elles y sont, sinon la plage affichée (computeRange, 30 jours
 * par défaut). Sans elles, le backend refuse (422 : « custom » exige from et to)
 * — c'était le cas juste après un clic sur « Dates ».
 */
export function summaryRange(
  periodId: string,
  customFrom: string,
  customTo: string,
  start: string,
  end: string
): { from?: string; to?: string } {
  if (periodId !== 'custom') return {}
  return { from: customFrom || start, to: customTo || end }
}

/**
 * Opérations prises en compte par la page Analyses : ventes et dépenses
 * seulement. Les apports et retraits (trésorerie) ne sont jamais des ventes ni
 * des dépenses — ils apparaissaient dans « Opérations de la période » comme
 * une dépense (rouge, « − »).
 */
export function salesAndExpenses<T extends { type: string }>(transactions: T[]): T[] {
  return transactions.filter((tx) => tx.type === 'sale' || tx.type === 'expense')
}

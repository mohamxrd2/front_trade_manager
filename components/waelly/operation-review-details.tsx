'use client'

import * as React from 'react'

import { OperationFlags } from '@/components/waelly/operation-flags'
import type { Operation } from '@/lib/services/operations'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { formatDate } from '@/lib/i18n/format'

const KNOWN_REASONS = ['too_old', 'future_date', 'article_deleted', 'variation_deleted', 'seller_suspended', 'seller_permission_revoked']

/** Libellés des raisons « à valider » (inconnues ignorées). */
export function reviewReasonLabels(reasons: string[], t: (key: string) => string): string[] {
  return reasons.filter((r) => KNOWN_REASONS.includes(r)).map((r) => t(`wallet.review.reason.${r}`))
}

/**
 * Étape D5 — dans le détail d'une opération (fenêtre et feuille) : badges,
 * raisons « à valider » et code provisoire du ticket hors ligne. Rien pour
 * une opération ordinaire.
 */
function OperationReviewDetails({ operation }: { operation: Operation | undefined | null }) {
  const { t, language } = useTranslation()
  if (!operation) return null

  const reasons = operation.reviewStatus === 'pending' ? reviewReasonLabels(operation.reviewReasons, t) : []
  const flagged = operation.reviewStatus === 'pending' || operation.priceMismatch || operation.stockConflict
  if (!flagged && !operation.offlineCode) return null

  return (
    <div data-slot="waelly-operation-review" className="flex flex-col gap-2 rounded-tile border border-line px-4 py-3">
      <OperationFlags
        reviewStatus={operation.reviewStatus}
        priceMismatch={operation.priceMismatch}
        stockConflict={operation.stockConflict}
      />
      {reasons.length > 0 ? (
        <ul className="m-0 flex list-disc flex-col gap-0.5 pl-4 text-[13px] text-ink-2">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      {operation.clientDate ? (
        <span className="text-xs text-subtle">
          {t('wallet.review.phoneDate', { date: formatDate(operation.clientDate, language, 'D MMM YYYY · HH:mm') })}
        </span>
      ) : null}
      {operation.offlineCode ? (
        <span className="font-mono text-xs text-subtle">{t('wallet.review.offlineCode', { code: operation.offlineCode })}</span>
      ) : null}
    </div>
  )
}

export { OperationReviewDetails }

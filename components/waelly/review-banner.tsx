'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Clock3 } from 'lucide-react'

import { keys } from '@/lib/query-keys'
import { getReviewSummary } from '@/lib/services/operations'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { cn } from '@/lib/utils'

/**
 * Étape D5 — bandeau « N ventes à valider » du Portefeuille (propriétaire et
 * managers) : ventes reçues après une période hors ligne qui attendent une
 * décision. Invisible tant qu'il n'y en a pas : le Portefeuille reste le même.
 */
function ReviewBanner({ enabled, className }: { enabled: boolean; className?: string }) {
  const { t } = useTranslation()
  const { data } = useQuery({
    queryKey: keys.operations.reviewSummary(),
    queryFn: getReviewSummary,
    enabled,
    staleTime: 30_000,
  })

  if (!enabled || !data || data.pending === 0) return null

  return (
    <Link
      href="/wallet/review"
      data-slot="waelly-review-banner"
      className={cn(
        'flex min-h-14 items-center gap-3 rounded-tile border border-warning/30 bg-warning-bg px-4 py-3 text-left',
        className
      )}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-warning">
        <Clock3 className="size-[18px]" strokeWidth={2.2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-bold text-ink">{t('wallet.review.banner', { count: data.pending })}</span>
        <span className="truncate text-xs text-ink-3">{t('wallet.review.bannerHint')}</span>
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-sm font-bold text-brand-700">
        {t('wallet.review.bannerAction')}
        <ChevronRight className="size-4" strokeWidth={2.4} />
      </span>
    </Link>
  )
}

export { ReviewBanner }

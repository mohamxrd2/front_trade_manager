'use client'

import * as React from 'react'

import { StatusBadge } from '@/components/waelly/status-badge'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { cn } from '@/lib/utils'

/**
 * Étape D5 — badges d'une vente reçue hors ligne : « À valider » (avertissement),
 * « Écart de prix » (info), « Stock négatif » (danger). Rien pour une
 * opération ordinaire : la liste du web reste exactement la même.
 */
interface OperationFlagsProps {
  reviewStatus?: string | null
  priceMismatch?: boolean
  stockConflict?: boolean
  className?: string
}

function OperationFlags({ reviewStatus, priceMismatch, stockConflict, className }: OperationFlagsProps) {
  const { t } = useTranslation()
  const pending = reviewStatus === 'pending'

  if (!pending && !priceMismatch && !stockConflict) return null

  return (
    <span data-slot="waelly-operation-flags" className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {pending ? <StatusBadge tone="warning" label={t('wallet.flags.pending')} /> : null}
      {priceMismatch ? <StatusBadge tone="info" label={t('wallet.flags.priceMismatch')} /> : null}
      {stockConflict ? <StatusBadge tone="danger" label={t('wallet.flags.stockConflict')} /> : null}
    </span>
  )
}

export { OperationFlags }
export type { OperationFlagsProps }

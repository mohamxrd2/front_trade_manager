'use client'

import * as React from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronLeft, Clock3 } from 'lucide-react'

import { Amount } from '@/components/waelly/amount'
import { Button } from '@/components/waelly/button'
import { OperationFlags } from '@/components/waelly/operation-flags'
import { reviewReasonLabels } from '@/components/waelly/operation-review-details'
import { StatusBadge } from '@/components/waelly/status-badge'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Textarea } from '@/components/ui/textarea'
import { keys } from '@/lib/query-keys'
import {
  cancelOperation,
  getOperations,
  getReviewSummary,
  validateOperation,
  type Operation,
} from '@/lib/services/operations'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { formatDate, formatNumber } from '@/lib/i18n/format'

/**
 * Étape D5 — « Ventes à valider » : ventes reçues après une période hors
 * ligne (plus de 7 jours après leur date, date du téléphone dans le futur,
 * article ou variation supprimés entre-temps). Le propriétaire les valide
 * (elles restent comptées) ou les annule avec une raison (stock remis, vente
 * retirée des totaux). Les autres rôles voient la liste sans pouvoir agir.
 */
const PENDING_PARAMS = { review_status: 'pending' as const, per_page: 50 }

export default function ReviewSalesPage() {
  const { t, language } = useTranslation()
  const queryClient = useQueryClient()
  const [cancelTarget, setCancelTarget] = React.useState<Operation | null>(null)
  const [reason, setReason] = React.useState('')

  const { data: summary } = useQuery({ queryKey: keys.operations.reviewSummary(), queryFn: getReviewSummary })
  const { data, isLoading } = useQuery({
    queryKey: keys.operations.list(PENDING_PARAMS),
    queryFn: () => getOperations(PENDING_PARAMS),
  })
  const operations = data?.operations ?? []
  const canReview = summary?.can_review ?? false

  const refreshAll = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.operations.all }),
      queryClient.invalidateQueries({ queryKey: keys.transactions.all }),
      queryClient.invalidateQueries({ queryKey: keys.analytics.all }),
      queryClient.invalidateQueries({ queryKey: keys.dashboard.all }),
    ])

  const validate = useMutation({
    mutationFn: (operation: Operation) => validateOperation(operation.id),
    onSuccess: async () => {
      toast.success(t('wallet.review.validated'))
      await refreshAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const cancel = useMutation({
    mutationFn: ({ operation, why }: { operation: Operation; why: string }) => cancelOperation(operation.id, why),
    onSuccess: async () => {
      toast.success(t('wallet.review.cancelled'))
      setCancelTarget(null)
      setReason('')
      await refreshAll()
    },
    onError: (error: Error) => toast.error(error.message),
  })

  const reasonValid = reason.trim().length >= 3
  const busy = validate.isPending || cancel.isPending

  return (
    <div className="flex flex-col gap-5 pb-28 lg:pb-0">
      <div className="flex flex-col gap-1.5">
        <Link href="/wallet" className="flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-brand-700">
          <ChevronLeft className="size-4" strokeWidth={2.4} />
          {t('wallet.review.back')}
        </Link>
        <h1 className="text-[28px] font-bold tracking-tight text-ink">{t('wallet.review.title')}</h1>
        {operations.length > 0 ? (
          <span className="text-sm text-subtle">{t('wallet.review.subtitle', { count: operations.length })}</span>
        ) : null}
        {!canReview && operations.length > 0 ? (
          <span className="text-sm text-subtle">{t('wallet.review.readOnly')}</span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-[180px] animate-pulse rounded-panel bg-surface-soft" />
          ))}
        </div>
      ) : operations.length === 0 ? (
        <section className="flex flex-col items-center gap-3 rounded-panel bg-surface px-5 py-12 text-center shadow-card">
          <span className="flex size-12 items-center justify-center rounded-full bg-success-bg text-success-strong">
            <Clock3 className="size-5" strokeWidth={2.2} />
          </span>
          <span className="text-[17px] font-bold text-ink">{t('wallet.review.empty')}</span>
          <span className="max-w-[46ch] text-sm text-subtle">{t('wallet.review.emptyHint')}</span>
        </section>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {operations.map((operation) => {
            const reasons = reviewReasonLabels(operation.reviewReasons, t)
            return (
              <li key={operation.id} className="flex flex-col gap-3.5 rounded-panel bg-surface p-4 shadow-card sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-mono text-sm font-bold text-ink">{operation.code}</span>
                    <span className="text-xs text-subtle">
                      {t('wallet.review.soldOn', { date: formatDate(operation.date, language, 'D MMM YYYY · HH:mm') })}
                      {operation.createdBy?.name ? ` · ${t('wallet.review.by', { name: operation.createdBy.name })}` : ''}
                    </span>
                    {operation.offlineCode ? (
                      <span className="font-mono text-xs text-subtle">{t('wallet.review.offlineCode', { code: operation.offlineCode })}</span>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-lg font-bold text-success">
                    +<Amount value={operation.totalAmount} /> F
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {reasons.map((label) => (
                    <StatusBadge key={label} tone="warning" label={label} />
                  ))}
                  <OperationFlags priceMismatch={operation.priceMismatch} stockConflict={operation.stockConflict} />
                </div>

                {operation.clientDate ? (
                  <span className="text-xs text-subtle">
                    {t('wallet.review.phoneDate', { date: formatDate(operation.clientDate, language, 'D MMM YYYY · HH:mm') })}
                  </span>
                ) : null}

                <div className="flex flex-col divide-y divide-divider rounded-tile border border-line">
                  {operation.lines.map((line) => {
                    const priceDiffers = line.catalogPrice != null && line.unitPrice != null && Math.abs(line.catalogPrice - line.unitPrice) >= 0.005
                    return (
                      <div key={line.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-sm">
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span className="text-ink-2">
                            {line.articleName || line.name}
                            {line.variationName ? ` · ${line.variationName}` : ''}
                            {line.quantity && line.quantity > 1 ? ` ×${line.quantity}` : ''}
                          </span>
                          {priceDiffers ? (
                            <span className="text-xs text-info">
                              {t('wallet.review.catalogPrice', { price: `${formatNumber(line.catalogPrice!, language, { maximumFractionDigits: 0 })} F` })}
                            </span>
                          ) : null}
                          {line.stockShortfall ? (
                            <span className="text-xs font-semibold text-danger">{t('wallet.review.shortfall', { count: line.stockShortfall })}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 font-semibold text-ink">
                          <Amount value={line.amount} /> F
                        </span>
                      </div>
                    )
                  })}
                </div>

                {canReview ? (
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => {
                        setReason('')
                        setCancelTarget(operation)
                      }}
                      className="w-full sm:w-auto"
                    >
                      {t('wallet.review.cancel')}
                    </Button>
                    <Button
                      variant="primary"
                      disabled={busy}
                      onClick={() => validate.mutate(operation)}
                      className="w-full sm:w-auto"
                    >
                      {t('wallet.review.validate')}
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      <AlertDialog open={cancelTarget !== null} onOpenChange={(open) => (open ? null : setCancelTarget(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('wallet.review.cancelDialog.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('wallet.review.cancelDialog.description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">{t('wallet.review.cancelDialog.reasonLabel')}</span>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('wallet.review.cancelDialog.reasonPlaceholder')}
              maxLength={500}
              rows={3}
              autoFocus
            />
            <span className="text-xs text-subtle">{t('wallet.review.cancelDialog.reasonHint')}</span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancel.isPending}>{t('wallet.review.cancelDialog.keep')}</AlertDialogCancel>
            <Button
              variant="danger"
              disabled={!reasonValid || cancel.isPending}
              onClick={() => cancelTarget && cancel.mutate({ operation: cancelTarget, why: reason.trim() })}
            >
              {t('wallet.review.cancelDialog.confirm')}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

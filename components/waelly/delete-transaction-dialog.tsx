'use client'

import * as React from 'react'

import type { Transaction } from '@/lib/services/transactions'
import { useDeletionConsequence } from '@/lib/hooks/useDeletionConsequence'
import { formatTransactionSummary } from '@/lib/transactions/transaction-summary'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

interface DeleteTransactionDialogProps {
  transaction: Transaction | null
  onOpenChange: (open: boolean) => void
  /** Appel au serveur ; lève l'erreur pour qu'elle s'affiche dans la fenêtre. */
  onConfirm: (transaction: Transaction) => Promise<void>
}

/**
 * Confirmation de suppression — partagée par le geste de glissement mobile,
 * le bottom sheet de détail (mobile) ET le dialog de détail (ordinateur) :
 * même titre, même résumé, même conséquence affichée, mêmes boutons
 * (Annuler/Supprimer, 44px minimum). Fenêtre ouverte pendant l'appel, erreur
 * affichée dedans (ConfirmDialog).
 */
function DeleteTransactionDialog({ transaction, onOpenChange, onConfirm }: DeleteTransactionDialogProps) {
  const { t, language } = useTranslation()
  const consequence = useDeletionConsequence(transaction)

  return (
    <ConfirmDialog
      open={transaction !== null}
      onOpenChange={onOpenChange}
      title={transaction?.type === 'expense' ? t('transactions.deleteDialog.titleExpense') : t('transactions.deleteDialog.titleSale')}
      description={
        <>
          {transaction ? formatTransactionSummary(transaction, language) : ''}
          <br />
          {consequence}
        </>
      }
      confirmLabel={t('common.delete')}
      onConfirm={() => (transaction ? onConfirm(transaction) : Promise.resolve())}
      errorFallback={t('transactions.deleteFlow.deleteFailed')}
    />
  )
}

export { DeleteTransactionDialog }
export type { DeleteTransactionDialogProps }

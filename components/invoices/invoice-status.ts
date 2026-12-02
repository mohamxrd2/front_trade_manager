import type { Invoice } from '@/lib/services/invoices'
import type { ToneKey } from '@/components/waelly'
import type { useTranslation } from '@/lib/i18n/hooks/useTranslation'

export interface InvoiceStatusDisplay {
  label: string
  tone: ToneKey
  strikethrough?: boolean
}

/**
 * Libellé + ton d'affichage d'une facture — reprend design/DESIGN.md § 7 et
 * les couleurs demandées : Brouillon (neutre), Envoyée (attention), Payée
 * (succès), En retard (danger), Annulée (neutre, texte barré).
 * `is_overdue` (calculé côté backend) prime sur le statut brut "unpaid" pour
 * ne jamais afficher "Envoyée" sur une facture en retard.
 */
export function getInvoiceStatusDisplay(
  invoice: Pick<Invoice, 'status' | 'is_overdue'>,
  t: ReturnType<typeof useTranslation>['t']
): InvoiceStatusDisplay {
  if (invoice.status === 'paid') return { label: t('invoices.status.paid'), tone: 'success' }
  if (invoice.status === 'cancelled') return { label: t('invoices.status.cancelled'), tone: 'neutral', strikethrough: true }
  if (invoice.status === 'draft') return { label: t('invoices.status.draft'), tone: 'neutral' }
  if (invoice.status === 'overdue' || invoice.is_overdue) return { label: t('invoices.status.overdue'), tone: 'danger' }
  return { label: t('invoices.status.sent'), tone: 'warning' }
}

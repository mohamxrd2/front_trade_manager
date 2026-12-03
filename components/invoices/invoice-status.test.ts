import { describe, expect, it } from 'vitest'

import en from '@/messages/en/invoices.json'

import { getInvoiceStatusDisplay } from './invoice-status'

// t minimal sur les vrais textes anglais : les libellés viennent des clés
// (avant : français en dur, même en anglais).
const t = ((key: string) => key.split('.').slice(1).reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], en)) as never

describe('getInvoiceStatusDisplay', () => {
  it('libellés traduits, ton par statut', () => {
    expect(getInvoiceStatusDisplay({ status: 'paid', is_overdue: false }, t)).toEqual({ label: 'Paid', tone: 'success' })
    expect(getInvoiceStatusDisplay({ status: 'draft', is_overdue: false }, t)).toEqual({ label: 'Draft', tone: 'neutral' })
    expect(getInvoiceStatusDisplay({ status: 'unpaid', is_overdue: false }, t)).toEqual({ label: 'Sent', tone: 'warning' })
    expect(getInvoiceStatusDisplay({ status: 'cancelled', is_overdue: false }, t)).toMatchObject({ label: 'Cancelled', strikethrough: true })
  })

  it('« en retard » calculé par le serveur prime sur « envoyée »', () => {
    expect(getInvoiceStatusDisplay({ status: 'unpaid', is_overdue: true }, t)).toEqual({ label: 'Overdue', tone: 'danger' })
  })
})

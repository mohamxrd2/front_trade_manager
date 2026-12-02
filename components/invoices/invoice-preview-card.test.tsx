// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { LanguageProvider } from '@/lib/i18n/context/LanguageContext'
import type { Invoice } from '@/lib/services/invoices'

import { InvoicePreviewCard } from './invoice-preview-card'

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false }) }))
vi.mock('@/contexts/SettingsContext', () => ({ useSettings: () => ({ settings: null, updateSettings: async () => {} }) }))

// L'API renvoie les pourcentages en texte à deux décimales (« 10.00 ») :
// la carte les affiche comme l'aperçu de création (« 10 % », « 18 % »).
const invoice = {
  id: 'inv', invoice_number: 'INV-2026-00003', status: 'paid', theme: 'classic',
  subtotal: '26000.00', discount_percent: '10.00', discount_amount: '2600.00',
  tax_percent: '18.50', tax_amount: '4329.00', shipping_fee: '0.00', total: '27729.00',
  issued_at: '2026-11-20T00:00:00.000000Z', due_date: '2026-12-05T00:00:00.000000Z',
  client: { id: 'c', name: 'Awa Konaté' }, company: { name: 'Boutique Mariam' }, items: [],
} as unknown as Invoice

describe('InvoicePreviewCard', () => {
  it('affiche remise et taxe sans zéros inutiles', () => {
    render(
      <LanguageProvider initialLanguage="fr">
        <InvoicePreviewCard invoice={invoice} />
      </LanguageProvider>,
    )
    expect(screen.getByText('Remise (10%)')).toBeTruthy()
    expect(screen.getByText('Taxes (18,5%)')).toBeTruthy()
    expect(screen.queryByText(/10\.00/)).toBeNull()
  })
})

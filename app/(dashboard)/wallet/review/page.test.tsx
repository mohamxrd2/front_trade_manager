// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import { translate } from '@/lib/i18n/translate'
import type { Operation, ReviewSummary } from '@/lib/services/operations'

vi.mock('@/lib/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, string | number>) => translate(key, 'fr', params), language: 'fr' }),
}))
vi.mock('@/components/waelly/amount', () => ({ Amount: ({ value }: { value: number }) => <span>{value}</span> }))
const toastMock = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))
vi.mock('sonner', () => ({ toast: toastMock }))

const api = vi.hoisted(() => ({
  getOperations: vi.fn(),
  getReviewSummary: vi.fn(),
  validateOperation: vi.fn(async () => undefined),
  cancelOperation: vi.fn(async () => undefined),
}))
vi.mock('@/lib/services/operations', () => api)

import ReviewSalesPage from './page'

function pending(overrides: Partial<Operation> = {}): Operation {
  return {
    id: 'op-1', type: 'sale', code: 'V-261120-0004', paymentMethod: 'especes', totalAmount: 15000,
    amountReceived: null, changeGiven: null, clientId: null, clientName: null, invoiceId: null, note: null,
    date: '2026-11-20T09:00:00Z', authorName: 'Fatou Diallo', createdBy: { id: 'u1', name: 'Fatou Diallo', role: 'cashier' },
    offlineCode: 'H-TEL1-0007', reviewStatus: 'pending', reviewReasons: ['too_old', 'article_deleted'],
    priceMismatch: true, stockConflict: false, clientDate: null,
    lines: [
      { id: 'l1', articleId: 'a1', variationId: null, name: 'Savon', articleName: 'Savon', variationName: null, quantity: 2, unitPrice: 4500, amount: 9000, catalogPrice: 5000, stockShortfall: 1 },
      { id: 'l2', articleId: null, variationId: null, name: 'Bougie parfumée', articleName: null, variationName: null, quantity: 1, unitPrice: 6000, amount: 6000, catalogPrice: null, stockShortfall: null },
    ],
    ...overrides,
  }
}

function renderPage(summary: Partial<ReviewSummary>, operations: Operation[]) {
  api.getReviewSummary.mockResolvedValue({ pending: operations.length, price_mismatch: 0, stock_conflict: 0, can_review: true, ...summary })
  api.getOperations.mockResolvedValue({ operations, meta: { total: operations.length, page: 1, per_page: 50, total_pages: 1 } })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ReviewSalesPage />
    </QueryClientProvider>
  )
}

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

describe('Ventes à valider (étape D5)', () => {
  test('liste les ventes en attente : code, ticket, raisons, écart de prix, manque en stock', async () => {
    renderPage({}, [pending()])

    expect(await screen.findByText('V-261120-0004')).toBeTruthy()
    expect(api.getOperations).toHaveBeenCalledWith({ review_status: 'pending', per_page: 50 })
    expect(screen.getByText('Ticket H-TEL1-0007')).toBeTruthy()
    expect(screen.getByText('Reçue plus de 7 jours après la vente')).toBeTruthy()
    expect(screen.getByText('Article supprimé entre-temps')).toBeTruthy()
    expect(screen.getByText('Écart de prix')).toBeTruthy()
    expect(screen.getByText(/Catalogue : 5 ?000 F|Catalogue : 5 000 F|Catalogue : 5000 F/)).toBeTruthy()
    expect(screen.getByText('1 manquant en stock')).toBeTruthy()
    expect(screen.getByText('Bougie parfumée')).toBeTruthy()
  })

  test('valider : appelle l’API et confirme', async () => {
    renderPage({}, [pending()])
    fireEvent.click(await screen.findByRole('button', { name: 'Valider' }))

    await waitFor(() => expect(api.validateOperation).toHaveBeenCalledWith('op-1'))
    expect(toastMock.success).toHaveBeenCalledWith('Vente validée')
  })

  test('annuler : raison obligatoire (3 caractères), puis envoyée', async () => {
    renderPage({}, [pending()])
    fireEvent.click(await screen.findByRole('button', { name: 'Annuler la vente' }))

    const confirm = () => screen.getAllByRole('button', { name: 'Annuler la vente' }).at(-1)!
    expect((confirm() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('Ex. vente saisie deux fois'), { target: { value: 'ok' } })
    expect((confirm() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByPlaceholderText('Ex. vente saisie deux fois'), { target: { value: '  Doublon  ' } })
    expect((confirm() as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(confirm())

    await waitFor(() => expect(api.cancelOperation).toHaveBeenCalledWith('op-1', 'Doublon'))
    expect(toastMock.success).toHaveBeenCalledWith('Vente annulée — le stock a été remis')
  })

  test('autre rôle que le propriétaire : liste visible, sans boutons', async () => {
    renderPage({ can_review: false }, [pending()])

    expect(await screen.findByText('V-261120-0004')).toBeTruthy()
    expect(screen.getByText('Seul le propriétaire peut valider ou annuler une vente.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Valider' })).toBeNull()
  })

  test('rien à valider : message vide', async () => {
    renderPage({}, [])
    expect(await screen.findByText('Aucune vente à valider')).toBeTruthy()
  })
})

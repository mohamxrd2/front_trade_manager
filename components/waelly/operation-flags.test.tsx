// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import { translate } from '@/lib/i18n/translate'
import { OperationFlags } from './operation-flags'
import { OperationReviewDetails, reviewReasonLabels } from './operation-review-details'
import type { Operation } from '@/lib/services/operations'

vi.mock('@/lib/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, string | number>) => translate(key, 'fr', params), language: 'fr' }),
}))

afterEach(cleanup)

const t = (key: string) => translate(key, 'fr')

function operation(overrides: Partial<Operation> = {}): Operation {
  return {
    id: 'op-1', type: 'sale', code: 'V-261201-0001', paymentMethod: 'especes', totalAmount: 5000,
    amountReceived: null, changeGiven: null, clientId: null, clientName: null, invoiceId: null, note: null,
    date: '2026-11-20T09:00:00Z', lines: [], authorName: null, createdBy: null,
    offlineCode: null, reviewStatus: null, reviewReasons: [], priceMismatch: false, stockConflict: false, clientDate: null,
    ...overrides,
  }
}

describe('badges d’une vente reçue hors ligne (étape D5)', () => {
  test('opération ordinaire : aucun badge, rien n’est ajouté à la liste', () => {
    const { container } = render(<OperationFlags reviewStatus={null} priceMismatch={false} stockConflict={false} />)
    expect(container.innerHTML).toBe('')
  })

  test('à valider, écart de prix, stock négatif : trois badges, tons distincts', () => {
    render(<OperationFlags reviewStatus="pending" priceMismatch stockConflict />)
    expect(screen.getByText('À valider').className).toContain('bg-warning-bg')
    expect(screen.getByText('Écart de prix').className).toContain('bg-info-bg')
    expect(screen.getByText('Stock négatif').className).toContain('bg-danger-bg')
  })

  test('une vente validée n’est plus « à valider »', () => {
    render(<OperationFlags reviewStatus="validated" priceMismatch />)
    expect(screen.queryByText('À valider')).toBeNull()
    expect(screen.getByText('Écart de prix')).toBeTruthy()
  })

  test('raisons : libellés en clair, raisons inconnues ignorées', () => {
    expect(reviewReasonLabels(['too_old', 'article_deleted', 'inconnue'], t)).toEqual([
      'Reçue plus de 7 jours après la vente',
      'Article supprimé entre-temps',
    ])
  })

  test('raisons liées au vendeur d’origine (synchro) : suspendu, permission retirée', () => {
    expect(reviewReasonLabels(['seller_suspended', 'seller_permission_revoked'], t)).toEqual([
      'Vendeur suspendu depuis la vente',
      'Permission de vendre retirée au vendeur depuis la vente',
    ])
  })

  test('détail : badges, raisons et code provisoire du ticket ; rien pour une opération ordinaire', () => {
    const { container, rerender } = render(<OperationReviewDetails operation={operation()} />)
    expect(container.innerHTML).toBe('')

    rerender(<OperationReviewDetails operation={operation({ reviewStatus: 'pending', reviewReasons: ['future_date'], offlineCode: 'H-TEL1-0007', clientDate: '2026-12-01T12:00:00Z' })} />)
    expect(screen.getByText('À valider')).toBeTruthy()
    expect(screen.getByText('Date du téléphone dans le futur')).toBeTruthy()
    expect(screen.getByText('Ticket H-TEL1-0007')).toBeTruthy()
    expect(screen.getByText(/Date indiquée par le téléphone/)).toBeTruthy()
  })
})

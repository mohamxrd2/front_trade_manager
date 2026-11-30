// @vitest-environment jsdom
import * as React from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { translate } from '@/lib/i18n/translate'

let hidden = false
vi.mock('@/contexts/AmountVisibilityContext', () => ({ useAmountVisibility: () => ({ hidden }) }))
vi.mock('@/lib/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, string | number>) => translate(key, 'fr', params), language: 'fr' }),
}))
vi.mock('@/lib/utils/currency', () => ({ useCurrency: () => ({ currency: 'FCFA' }) }))

import { FitText } from './fit-text'
import { Amount } from './amount'

/**
 * jsdom ne met rien en page : largeur disponible imposée, largeur du texte
 * simulée à 10 px par caractère, multipliée par le zoom appliqué.
 */
let available = 300
beforeEach(() => {
  hidden = false
  available = 300
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.slot === 'fit-text' ? available : 0
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const zoom = Number(this.style.zoom || 1)
    const width = (this.textContent ?? '').length * 10 * zoom
    return { width, height: 20, top: 0, left: 0, right: width, bottom: 20, x: 0, y: 0, toJSON() {} } as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const big = () => (
  <FitText>
    <Amount value={999999999} currency />
  </FitText>
)
const inner = () => document.querySelector('[data-slot="fit-text"] > span') as HTMLElement

describe('FitText — un chiffre de tuile ne déborde jamais', () => {
  test('assez de place : taille normale, montant complet', () => {
    available = 400
    render(big())
    expect(inner().style.zoom ?? '').toBe('')
    expect(screen.getByText('999 999 999')).toBeTruthy()
  })

  test('un peu juste : texte réduit (jamais sous 60 %), montant complet', () => {
    // « 999 999 999 » + « FCFA » ≈ 150 px simulés : 100 px disponibles → ×0,66.
    available = 100
    render(big())
    const zoom = Number(inner().style.zoom)
    expect(zoom).toBeGreaterThanOrEqual(0.6)
    expect(zoom).toBeLessThan(1)
    expect(document.querySelector('[data-compact]')).toBeNull()
  })

  test('trop étroit : format court « 1 Md FCFA », montant complet au survol et au toucher', async () => {
    available = 60
    render(big())
    const button = document.querySelector('[data-compact]') as HTMLButtonElement
    expect(button).not.toBeNull()
    expect(button.textContent?.replace(/\s/g, ' ')).toMatch(/^1 Md\s?FCFA$/)
    expect(button.title.replace(/\s/g, ' ')).toBe('999 999 999 FCFA')
    expect(button.getAttribute('aria-label')?.replace(/\s/g, ' ')).toBe('Montant complet : 999 999 999 FCFA')
    await act(async () => fireEvent.click(button))
    expect(document.querySelector('[data-slot="popover-content"]')?.textContent?.replace(/\s/g, ' ')).toBe('999 999 999 FCFA')
  })

  test('12 500 000 en format court : « 12,5 M »', () => {
    available = 40
    render(
      <FitText>
        <Amount value={12500000} currency />
      </FitText>
    )
    expect(document.querySelector('[data-compact]')?.textContent?.replace(/\s/g, ' ')).toMatch(/^12,5 M\s?FCFA$/)
  })

  test('montant masqué : jamais de format court ni de montant complet révélé, juste réduit', () => {
    hidden = true
    available = 60
    render(big())
    expect(document.querySelector('[data-compact]')).toBeNull()
    expect(document.body.textContent).not.toContain('999')
    expect(document.body.textContent).toContain('Montant masqué')
  })

  test('la place revient : retour au montant complet', async () => {
    available = 60
    const { rerender } = render(big())
    expect(document.querySelector('[data-compact]')).not.toBeNull()
    available = 400
    rerender(<div>{big()}</div>)
    await act(async () => {})
    expect(document.querySelector('[data-compact]')).toBeNull()
  })
})

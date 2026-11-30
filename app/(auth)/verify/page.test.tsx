// @vitest-environment jsdom
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import { translate } from '@/lib/i18n/translate'

/*
 * fix/verify-lint — l'erreur de lint (React Compiler) venait de `t` absent
 * des dépendances de handleComplete. Comportement inchangé : on vérifie ici
 * chaque issue de la vérification du code d'inscription.
 */
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams('email=awa%40example.test'),
}))
const auth = vi.hoisted(() => ({ verifyRegistration: vi.fn(), resendRegistrationCode: vi.fn() }))
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }))
vi.mock('@/lib/i18n/hooks/useTranslation', () => ({
  useTranslation: () => ({ t: (key: string, params?: Record<string, string | number>) => translate(key, 'fr', params), language: 'fr' }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
// Saisie du code : un bouton qui « complète » le code, le reste du composant est réel.
vi.mock('@/components/auth', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    OtpInput: ({ onComplete, disabled }: { onComplete: (code: string) => void; disabled?: boolean }) => (
      <button type="button" disabled={disabled} onClick={() => onComplete('123456')}>saisir le code</button>
    ),
  }
})

import VerifyPage from './page'

async function submitCode() {
  await act(async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'saisir le code' })[0])
  })
}

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

describe('vérification du code d’inscription', () => {
  test('code correct : vers l’onboarding (ou le tableau de bord s’il est terminé)', async () => {
    auth.verifyRegistration.mockResolvedValue({ success: true, onboardingComplete: false })
    render(<VerifyPage />)
    await submitCode()
    expect(auth.verifyRegistration).toHaveBeenCalledWith({ email: 'awa@example.test', code: '123456' })
    expect(router.replace).toHaveBeenCalledWith('/onboarding')

    cleanup()
    auth.verifyRegistration.mockResolvedValue({ success: true, onboardingComplete: true })
    render(<VerifyPage />)
    await submitCode()
    expect(router.replace).toHaveBeenLastCalledWith('/dashboard')
  })

  test.each([
    [410, undefined, translate('auth.verify.codeExpired', 'fr')],
    [429, undefined, translate('auth.verify.tooManyAttempts', 'fr')],
    [422, 'Code incorrect. 2 tentative(s) restante(s).', translate('auth.verify.incorrectCodeWithRemaining', 'fr', { remaining: 2 })],
  ])('erreur %i : message traduit affiché', async (status, error, expected) => {
    auth.verifyRegistration.mockResolvedValue({ success: false, status, error })
    render(<VerifyPage />)
    await submitCode()
    expect(screen.getAllByRole('alert')[0].textContent).toBe(expected)
  })

  test('compte introuvable (404) : retour à l’inscription', async () => {
    auth.verifyRegistration.mockResolvedValue({ success: false, status: 404 })
    render(<VerifyPage />)
    await submitCode()
    expect(router.replace).toHaveBeenCalledWith('/signup')
  })
})

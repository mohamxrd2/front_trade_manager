'use client'

import Link from 'next/link'
import { Check } from 'lucide-react'

import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'

/* ============================= Ordinateur : colonne de verre ============================= */

interface StepsAsideProps {
  current: 2 | 3
}

export function StepsAside({ current }: StepsAsideProps) {
  const { t } = useTranslation()
  return (
    <aside
      className="flex flex-[1_1_280px] flex-col gap-[26px] rounded-[28px] p-[26px]"
      style={{
        background: 'linear-gradient(180deg, var(--glass-panel-from), var(--glass-panel-to))',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        border: '1px solid var(--glass-panel-border)',
        boxShadow: 'inset 0 1px 1px var(--glass-shine), 0 20px 50px var(--glass-panel-shadow)',
      }}
    >
      <div className="flex items-center gap-2.5">
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-[11px] text-[18px] font-extrabold text-white"
          style={{ background: 'var(--background-image-hero)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.2)' }}
        >
          W
        </span>
        <span className="text-[20px] font-extrabold text-ink">Waelly</span>
      </div>

      <ol aria-label={t('onboarding.progress.ariaLabel')} className="flex flex-col gap-1.5">
        {/* Étape 1 — toujours terminée pour arriver ici (inscription + code vérifié) */}
        <li className="flex items-center gap-3 rounded-2xl bg-success-bg p-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-white">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-bold text-success-strong">{t('onboarding.progress.step1Title')}</span>
            <span className="text-xs text-success-strong">{t('onboarding.progress.step1Subtitle')}</span>
          </span>
        </li>

        {/* Étape 2 — terminée (cliquable) si on est à l'étape 3, active sinon */}
        {current === 3 ? (
          <li>
            <Link
              href="/onboarding/entreprise"
              className="flex items-center gap-3 rounded-2xl bg-success-bg p-3 transition-opacity hover:opacity-90"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-success text-white">
                <Check className="size-4" strokeWidth={3} />
              </span>
              <span className="flex flex-col">
                <span className="text-sm font-bold text-success-strong">{t('onboarding.progress.step2Title')}</span>
                <span className="text-xs text-success-strong">{t('onboarding.progress.step2Subtitle')}</span>
              </span>
            </Link>
          </li>
        ) : (
          <li
            aria-current="step"
            className="flex items-center gap-3 rounded-2xl p-3"
            style={{
              background: 'linear-gradient(180deg, var(--glass-active-from), var(--glass-active-to))',
              boxShadow: 'inset 0 0 0 1px var(--glass-active-ring)',
            }}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-extrabold text-white">
              2
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold text-ink">{t('onboarding.progress.step2Title')}</span>
              <span className="text-xs text-subtle">{t('onboarding.progress.step2Subtitle')}</span>
            </span>
          </li>
        )}

        {/* Étape 3 — active si current===3, à venir sinon */}
        {current === 3 ? (
          <li
            aria-current="step"
            className="flex items-center gap-3 rounded-2xl p-3"
            style={{
              background: 'linear-gradient(180deg, var(--glass-active-from), var(--glass-active-to))',
              boxShadow: 'inset 0 0 0 1px var(--glass-active-ring)',
            }}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-extrabold text-white">
              3
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold text-ink">{t('onboarding.progress.step3Title')}</span>
              <span className="text-xs text-subtle">{t('onboarding.progress.step3Subtitle')}</span>
            </span>
          </li>
        ) : (
          <li className="flex items-center gap-3 rounded-2xl p-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-neutral-bg text-sm font-extrabold text-ink-3">
              3
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold text-ink">{t('onboarding.progress.step3Title')}</span>
              <span className="text-xs text-subtle">{t('onboarding.progress.step3Subtitle')}</span>
            </span>
          </li>
        )}
      </ol>
    </aside>
  )
}

/* ============================= Mobile : barre à 3 segments ============================= */

interface StepsBarProps {
  current: 2 | 3
  className?: string
}

export function StepsBar({ current, className }: StepsBarProps) {
  return (
    <div className={cn('grid grid-cols-3 gap-1.5', className)} aria-hidden="true">
      {[1, 2, 3].map((segment) => (
        <span
          key={segment}
          className={cn('h-[5px] rounded-[3px]', segment <= current ? 'bg-brand-500' : 'bg-line-strong')}
        />
      ))}
    </div>
  )
}

"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/lib/utils"
import { useTranslation } from "@/lib/i18n/hooks/useTranslation"
import { formatNumber } from "@/lib/i18n/format"

/**
 * Pagination numérotée — design/DESIGN.md § 7 (tableaux). Introduite pour
 * /wallet (Portefeuille), réutilisée telle quelle par /invoices (Factures).
 * Ne montre jamais plus de ~7 boutons : 1 … courante-1 courante courante+1 …
 * dernière, pour ne jamais déborder même avec des dizaines de pages.
 */
interface PaginationProps {
  page: number
  pageCount: number
  onPageChange: (page: number) => void
  /** Résumé affiché à gauche, ex. "10 opération(s) affichée(s) sur 42" */
  summary?: React.ReactNode
  className?: string
}

/**
 * Pages affichées : 1, la courante ±1 et la dernière, dans l'ordre, sans
 * doublon — calculées directement, quel que soit le nombre de pages. (Avant :
 * une liste de TOUTES les pages filtrée ensuite — avec un nombre de pages
 * énorme, Safari gelait et Chrome bloquait la page plusieurs secondes.)
 */
export function visiblePageNumbers(page: number, pageCount: number): number[] {
  const last = Math.max(1, Math.floor(pageCount))
  const current = Math.min(Math.max(1, Math.floor(page)), last)
  const pages = new Set([1, current - 1, current, current + 1, last])
  return [...pages].filter((p) => p >= 1 && p <= last).sort((a, b) => a - b)
}

function Pagination({ page, pageCount, onPageChange, summary, className }: PaginationProps) {
  const { t, language } = useTranslation()
  if (pageCount <= 1) return null

  const visiblePages = visiblePageNumbers(page, pageCount)
  const previous = () => onPageChange(Math.max(1, page - 1))
  const next = () => onPageChange(Math.min(pageCount, page + 1))
  const arrowClass =
    "flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface text-ink disabled:opacity-40"

  return (
    <div
      data-slot="waelly-pagination"
      className={cn(
        "flex flex-col items-center gap-2.5 text-[13px] text-subtle sm:flex-row sm:flex-wrap sm:justify-between",
        className
      )}
    >
      {summary ? <span className="text-center sm:text-left">{summary}</span> : <span className="hidden sm:block" />}
      {/* Téléphone (< sm) : version compacte sur UNE ligne, « ‹ 1 / 119 › »
          — la version numérotée s'étalait sur plusieurs lignes à 320/390 px. */}
      <span data-slot="waelly-pagination-compact" className="flex items-center gap-3 sm:hidden">
        <button type="button" onClick={previous} disabled={page === 1} aria-label={t('common.previous')} className={arrowClass}>
          <ChevronLeft className="size-4" strokeWidth={2.4} />
        </button>
        <span
          aria-label={t('common.pageOfCount', { page: formatNumber(page, language), count: formatNumber(pageCount, language) })}
          className="min-w-16 whitespace-nowrap text-center text-sm font-bold text-ink tabular-nums"
        >
          {formatNumber(page, language)} / {formatNumber(pageCount, language)}
        </span>
        <button type="button" onClick={next} disabled={page === pageCount} aria-label={t('common.next')} className={arrowClass}>
          <ChevronRight className="size-4" strokeWidth={2.4} />
        </button>
      </span>
      <span className="hidden flex-wrap justify-end gap-1.5 sm:flex">
        <button
          type="button"
          onClick={previous}
          disabled={page === 1}
          className="flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm font-bold text-ink disabled:opacity-40"
        >
          {t('common.previous')}
        </button>
        {visiblePages.map((p, i) => (
          <React.Fragment key={p}>
            {i > 0 && visiblePages[i - 1] !== p - 1 ? (
              <span className="flex min-h-11 items-center px-1 text-ink-3">…</span>
            ) : null}
            <button
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "flex min-h-11 min-w-11 items-center justify-center rounded-full text-sm font-bold",
                p === page ? "bg-active text-white" : "border border-line-strong bg-surface text-ink"
              )}
            >
              {p}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          onClick={next}
          disabled={page === pageCount}
          className="flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-3.5 text-sm font-bold text-ink disabled:opacity-40"
        >
          {t('common.next')}
        </button>
      </span>
    </div>
  )
}

export { Pagination }
export type { PaginationProps }

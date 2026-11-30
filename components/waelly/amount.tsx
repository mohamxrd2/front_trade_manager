"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { useAmountVisibility } from "@/contexts/AmountVisibilityContext"
import { useTranslation } from "@/lib/i18n/hooks/useTranslation"
import { useCurrency } from "@/lib/utils/currency"
import { formatAmountDisplay } from "@/lib/amount-visibility/format-amount"
import { formatNumber } from "@/lib/i18n/format"
import { useFit } from "@/components/waelly/fit-text"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

/**
 * Affichage UNIQUE pour tout montant sensible (solde, KPI, ligne de
 * transaction…) — respecte le réglage global masqué/visible
 * (AmountVisibilityProvider). Jamais utilisé sur un champ de SAISIE (prix
 * d'article, montant de vente/dépense) : ces champs restent toujours
 * modifiables normalement, voir le besoin d'origine.
 *
 * Largeur stable (tabular-nums + min-width dérivée du montant réel, jamais
 * de la valeur actuellement affichée) : aucun saut de mise en page au
 * basculement — voir lib/amount-visibility/format-amount.ts. Transition en
 * flou de 150 ms, désactivée sous prefers-reduced-motion (motion-reduce:).
 *
 * Lecteur d'écran : un montant masqué est annoncé comme « Montant masqué »
 * (texte sr-only dédié), jamais comme une suite de points — le texte visuel
 * et la devise sont donc retirés de l'arbre d'accessibilité (aria-hidden)
 * dans ce cas.
 */
interface AmountProps {
  value: number
  /** `true` : devise active de l'utilisateur (useCurrency()). Une chaîne : devise explicite. Omis : pas de devise affichée. */
  currency?: boolean | string
  className?: string
  options?: Intl.NumberFormatOptions
}

function Amount({ value, currency, className, options }: AmountProps) {
  const { hidden } = useAmountVisibility()
  const { t, language } = useTranslation()
  const { currency: activeCurrency } = useCurrency()

  const currencyLabel = currency === true ? activeCurrency : typeof currency === "string" ? currency : null
  const { text, minWidthCh } = formatAmountDisplay(value, language, hidden, options)

  // Dans une tuile qui s'ajuste (<FitText>) : format court s'il le faut.
  const fit = useFit()
  const id = React.useId()
  const register = fit?.register
  React.useLayoutEffect(() => {
    if (!register) return
    register(id, `${value}|${currencyLabel ?? ""}|${hidden}|${language}`)
    return () => register(id, null)
  }, [register, id, value, currencyLabel, hidden, language])

  if (fit?.compact && !hidden) {
    const short = formatNumber(value, language, { notation: "compact", maximumFractionDigits: 1 })
    const full = currencyLabel ? `${text} ${currencyLabel}` : text
    return (
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            data-slot="waelly-amount"
            data-compact=""
            title={full}
            aria-label={t("common.fullAmount", { amount: full })}
            className={cn("inline-flex cursor-help items-baseline gap-1 tabular-nums", className)}
          >
            <span>{short}</span>
            {currencyLabel ? <span>{currencyLabel}</span> : null}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" className="w-auto px-3 py-2 text-sm font-semibold tabular-nums">
          {full}
        </PopoverContent>
      </Popover>
    )
  }

  return (
    <span data-slot="waelly-amount" className={cn("inline-flex items-baseline gap-1", className)}>
      <span
        aria-hidden={hidden || undefined}
        // Dans une tuile qui s'ajuste, sa largeur est remesurée : pas de largeur
        // réservée (en `ch`, elle dépasse le texte réel, les séparateurs étant
        // des espaces fines, et écartait la devise du nombre).
        style={fit ? undefined : { minWidth: `${minWidthCh}ch` }}
        className={cn(
          "inline-block tabular-nums transition-[filter] duration-150 ease-out motion-reduce:transition-none",
          hidden && "blur-[3px] select-none"
        )}
      >
        {text}
      </span>
      {hidden ? <span className="sr-only">{t("common.amountHidden")}</span> : null}
      {currencyLabel ? (
        <span aria-hidden={hidden || undefined}>{currencyLabel}</span>
      ) : null}
    </span>
  )
}

export { Amount }
export type { AmountProps }

"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { formatNumber } from "@/lib/i18n/format"
import { useTranslation } from "@/lib/i18n/hooks/useTranslation"
import { useFit } from "@/components/waelly/fit-text"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

/**
 * Nombre (pas un montant : nombre de ventes, d'articles…) dans une tuile qui
 * s'ajuste (<FitText>) : complet, ou format court (« 1,2 M ») s'il ne tient
 * pas même réduit, avec le nombre complet au survol et au toucher.
 */
export function FitNumber({ value, options, className }: { value: number; options?: Intl.NumberFormatOptions; className?: string }) {
  const { t, language } = useTranslation()
  const fit = useFit()
  const id = React.useId()
  const register = fit?.register
  React.useLayoutEffect(() => {
    if (!register) return
    register(id, `${value}|${language}`)
    return () => register(id, null)
  }, [register, id, value, language])

  const full = formatNumber(value, language, options)
  if (!fit?.compact) return <span className={cn("tabular-nums", className)}>{full}</span>

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-compact=""
          title={full}
          aria-label={t("common.fullAmount", { amount: full })}
          className={cn("cursor-help tabular-nums", className)}
        >
          {formatNumber(value, language, { notation: "compact", maximumFractionDigits: 1 })}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" className="w-auto px-3 py-2 text-sm font-semibold tabular-nums">
        {full}
      </PopoverContent>
    </Popover>
  )
}

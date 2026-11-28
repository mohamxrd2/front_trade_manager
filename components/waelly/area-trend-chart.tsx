"use client"

import * as React from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { DotProps, TooltipProps } from "recharts"
import { ArrowUp } from "lucide-react"

import { cn } from "@/lib/utils"
import { useTranslation } from "@/lib/i18n/hooks/useTranslation"
import { useAmountVisibility } from "@/contexts/AmountVisibilityContext"
import { formatNumber } from "@/lib/i18n/format"
import { formatAmountDisplay } from "@/lib/amount-visibility/format-amount"
import type { AppLanguage } from "@/lib/i18n/current-language"

/**
 * Graphique de tendance « Monthly Trend » — design/DESIGN.md § 9.
 * Recharts AreaChart, ligne #5B3FE6, remplissage dégradé, grille pointillée
 * horizontale uniquement. Point et bulle de valeur STATIQUES sur le seul
 * dernier point (pas de survol) — comme Web-Tableau.dc.html.
 */
interface AreaTrendPoint {
  label: string
  value: number
}

interface AreaTrendSecondarySeries {
  data: AreaTrendPoint[]
  color?: string
  label?: string
}

interface AreaTrendChartProps {
  data: AreaTrendPoint[]
  trendPercent?: number
  trendLabel?: string
  title?: string
  actions?: React.ReactNode
  height?: number
  className?: string
  /** Borne haute explicite de l'axe Y (ex. palier arrondi 100k/300k/600k/2M) : fixe le domaine et les 4 graduations à [0, max/3, 2max/3, max] au lieu de l'auto-échelle Recharts. */
  yMax?: number
  /** Active l'infobulle Recharts au survol (ordinateur) / toucher (mobile) sur les points non-finaux — le dernier point garde sa bulle statique. */
  showTooltip?: boolean
  /** Seconde courbe (ex. dépenses) tracée en parallèle de la série principale, sur le même axe — même nombre de points / mêmes libellés que `data`. */
  secondarySeries?: AreaTrendSecondarySeries
  /** Libellé de la série principale, utilisé dans la légende quand `secondarySeries` est fourni. */
  primaryLabel?: string
}

type MergedPoint = AreaTrendPoint & { value2?: number }

function ChartTooltip({ active, payload, primaryLabel, secondaryLabel, secondaryColor, language, hidden }: TooltipProps<number, string> & { primaryLabel: string; secondaryLabel?: string; secondaryColor?: string; language: AppLanguage; hidden: boolean }) {
  if (!active || !payload?.length) return null
  const point = payload[0]?.payload as MergedPoint | undefined
  if (!point) return null
  return (
    <div className="flex flex-col gap-1 rounded-2xl border border-line-strong bg-surface px-3 py-2 text-xs font-bold text-ink shadow-card">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full" style={{ background: "var(--color-brand-500)" }} />
        {secondaryLabel ? `${primaryLabel} : ` : ""}{formatBubbleValue(point.value, language, hidden)}
      </span>
      {secondaryLabel && point.value2 !== undefined ? (
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: secondaryColor ?? "var(--color-danger)" }} />
          {secondaryLabel} : {formatBubbleValue(point.value2, language, hidden)}
        </span>
      ) : null}
    </div>
  )
}

// Masqué : une pastille de points courte et constante — un axe Y n'a pas
// besoin de refléter la longueur réelle du nombre (contrairement à <Amount>,
// voir lib/amount-visibility/format-amount.ts) puisque ses graduations ne
// doivent de toute façon jamais être comparées entre elles une fois masquées.
const HIDDEN_AXIS_LABEL = "•••"

function formatAbbreviated(value: number, language: AppLanguage, hidden: boolean): string {
  if (hidden) return HIDDEN_AXIS_LABEL
  const decimalSeparator = language === "en" ? "." : ","
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1).replace(".", decimalSeparator)}M`
  }
  if (Math.abs(value) >= 1_000) {
    return `${Math.round(value / 1_000)}k`
  }
  return String(value)
}

const formatBubbleValue = (value: number, language: AppLanguage, hidden: boolean): string =>
  `${formatAmountDisplay(value, language, hidden, { maximumFractionDigits: 0 }).text} F`

function LastPointMarker(
  props: DotProps & { index?: number; dataLength: number; language: AppLanguage; hidden: boolean }
) {
  const { cx, cy, index, dataLength, language, hidden } = props
  if (index !== dataLength - 1 || cx == null || cy == null) return null

  const label = formatBubbleValue((props as unknown as { payload?: { value: number } }).payload?.value ?? 0, language, hidden)
  const pillWidth = Math.max(54, label.length * 7 + 20)
  const pillHeight = 24
  // Le dernier point est toujours le plus à droite du graphique : on ancre
  // la pilule par son bord DROIT (juste après le point) plutôt que de la
  // centrer sur cx, pour qu'elle ne déborde jamais hors du cadre.
  const pillX = Math.max(4, cx + 6 - pillWidth)

  return (
    <g>
      <rect
        x={pillX}
        y={cy - pillHeight - 14}
        width={pillWidth}
        height={pillHeight}
        rx={pillHeight / 2}
        fill="var(--color-active)"
      />
      <text
        x={pillX + pillWidth / 2}
        y={cy - pillHeight / 2 - 14 + 4}
        textAnchor="middle"
        fontSize={12}
        fontWeight={700}
        fill="#FFFFFF"
      >
        {label}
      </text>
      <circle cx={cx} cy={cy} r={6} fill="var(--color-surface)" stroke="var(--color-brand-500)" strokeWidth={3} />
    </g>
  )
}

/** Marqueur de fin de la série secondaire (ex. dépenses) : un point simple, sans bulle, pour ne pas surcharger le graphique à côté de la bulle principale. */
function SecondaryLastPointMarker(
  props: DotProps & { index?: number; dataLength: number; color: string }
) {
  const { cx, cy, index, dataLength, color } = props
  if (index !== dataLength - 1 || cx == null || cy == null) return null
  return <circle cx={cx} cy={cy} r={5} fill="var(--color-surface)" stroke={color} strokeWidth={3} />
}

function AreaTrendChart({
  data,
  trendPercent,
  trendLabel,
  title,
  actions,
  height = 220,
  className,
  yMax,
  showTooltip = false,
  secondarySeries,
  primaryLabel,
}: AreaTrendChartProps) {
  const { t, language } = useTranslation()
  const { hidden } = useAmountVisibility()
  const resolvedTrendLabel = trendLabel ?? t("chart.defaultTrendLabel")
  const resolvedPrimaryLabel = primaryLabel ?? t("chart.defaultPrimaryLabel")
  const resolvedSecondaryLabel = secondarySeries?.label ?? (secondarySeries ? t("chart.defaultSecondaryLabel") : undefined)
  const gradientId = React.useId().replace(/:/g, "")
  const secondaryColor = secondarySeries?.color ?? "var(--color-danger)"
  const mergedData: MergedPoint[] = data.map((p, i) => ({
    ...p,
    value2: secondarySeries?.data[i]?.value,
  }))

  return (
    <div data-slot="waelly-area-trend-chart" className={cn("flex flex-col gap-3.5", className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {title ? <span className="text-base font-bold text-ink">{title}</span> : <span />}
          {actions}
        </div>
      )}

      {secondarySeries ? (
        <div className="flex gap-4 text-xs" style={{ color: "var(--color-ink-3)" }}>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded" style={{ background: "var(--color-brand-500)" }} />
            {resolvedPrimaryLabel}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-3 rounded" style={{ background: secondaryColor }} />
            {resolvedSecondaryLabel}
          </span>
        </div>
      ) : null}

      {typeof trendPercent === "number" ? (
        <span className="text-[13px] text-ink-3">
          <span className="inline-flex items-center gap-0.5 font-bold text-success">
            <ArrowUp className="size-3" strokeWidth={3} />
            {formatNumber(Math.abs(trendPercent), language, { maximumFractionDigits: 1 })} %
          </span>{" "}
          {resolvedTrendLabel}
        </span>
      ) : null}

      <div style={{ height: height + 28 }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={mergedData} margin={{ top: 28, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6A4CF0" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#6A4CF0" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid
              horizontal
              vertical={false}
              stroke="var(--color-line)"
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={(props) => {
                const { x, y, payload, index } = props
                const isLast = index === mergedData.length - 1
                return (
                  <text
                    x={x}
                    y={y + 14}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={isLast ? 700 : 400}
                    fill={isLast ? "var(--color-ink)" : "var(--color-subtle)"}
                  >
                    {payload.value}
                  </text>
                )
              }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "var(--color-subtle)" }}
              tickFormatter={(value: number) => formatAbbreviated(value, language, hidden)}
              width={36}
              domain={yMax ? [0, yMax] : undefined}
              ticks={yMax ? [0, yMax / 3, (yMax * 2) / 3, yMax] : undefined}
            />
            {showTooltip ? (
              <Tooltip
                content={
                  <ChartTooltip
                    primaryLabel={resolvedPrimaryLabel}
                    secondaryLabel={resolvedSecondaryLabel}
                    secondaryColor={secondaryColor}
                    language={language}
                    hidden={hidden}
                  />
                }
                cursor={{ stroke: "var(--color-line)" }}
              />
            ) : null}
            {secondarySeries ? (
              <Area
                type="monotone"
                dataKey="value2"
                stroke={secondaryColor}
                strokeWidth={2.5}
                fill="none"
                isAnimationActive={false}
                dot={({ key, ...dotProps }) => (
                  <SecondaryLastPointMarker
                    key={key ?? dotProps.index}
                    {...dotProps}
                    dataLength={mergedData.length}
                    color={secondaryColor}
                  />
                )}
                activeDot={showTooltip ? { r: 4, fill: secondaryColor, stroke: "var(--color-surface)", strokeWidth: 2 } : false}
              />
            ) : null}
            <Area
              type="monotone"
              dataKey="value"
              stroke="var(--color-brand-500)"
              strokeWidth={3}
              fill={`url(#${gradientId})`}
              isAnimationActive={false}
              dot={({ key, ...dotProps }) => (
                <LastPointMarker key={key ?? dotProps.index} {...dotProps} dataLength={mergedData.length} language={language} hidden={hidden} />
              )}
              activeDot={showTooltip ? { r: 5, fill: "var(--color-brand-500)", stroke: "var(--color-surface)", strokeWidth: 2 } : false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export { AreaTrendChart }
export type { AreaTrendChartProps, AreaTrendPoint }

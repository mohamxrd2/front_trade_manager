"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Taille minimale avant de passer au format court : 60 % de la taille du
 * design (ex. 26 px → 15,6 px dans une tuile de chiffres).
 */
const MIN_SCALE = 0.6

interface FitContextValue {
  /** Place insuffisante même réduit : les montants passent au format court. */
  compact: boolean
  /** Un montant annonce son contenu ; s'il change, la mesure repart de zéro. */
  register: (id: string, key: string | null) => void
}

const FitContext = React.createContext<FitContextValue | null>(null)

/** Contexte de <FitText> (null hors d'une tuile qui s'ajuste). */
export function useFit() {
  return React.useContext(FitContext)
}

interface FitTextProps {
  children: React.ReactNode
  className?: string
  minScale?: number
}

/**
 * Chiffre d'une tuile (KPI, héros, portefeuille) qui ne déborde jamais :
 * toujours sur une ligne ; s'il ne tient pas, la taille du texte est d'abord
 * réduite (jusqu'à `minScale`) ; si ça ne suffit pas, les montants
 * (<Amount>) passent au format court (« 12,5 M »), avec le montant complet
 * au survol et au toucher.
 *
 * `zoom` (et non `transform`) : la mise en page suit la taille réduite.
 */
export function FitText({ children, className, minScale = MIN_SCALE }: FitTextProps) {
  const outer = React.useRef<HTMLSpanElement>(null)
  const inner = React.useRef<HTMLSpanElement>(null)
  const [fit, setFit] = React.useState({ compact: false, scale: 1 })
  const fullWidth = React.useRef<number | null>(null)
  const keys = React.useRef(new Map<string, string>())
  const [contentKey, setContentKey] = React.useState("")

  const register = React.useCallback((id: string, key: string | null) => {
    if (key === null) keys.current.delete(id)
    else keys.current.set(id, key)
    const next = [...keys.current.values()].join("|")
    setContentKey((prev) => (prev === next ? prev : next))
  }, [])

  // Nouveau contenu : on remesure en pleine taille.
  React.useLayoutEffect(() => {
    fullWidth.current = null
    setFit((f) => (f.compact || f.scale !== 1 ? { compact: false, scale: 1 } : f))
  }, [contentKey])

  const measure = React.useCallback(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return
    const available = o.clientWidth
    if (!available) return
    // Largeur naturelle mesurée SANS zoom (retiré le temps de la lecture) :
    // les navigateurs n'appliquent pas tous le zoom au rectangle de la même
    // façon (Safari), et une division par l'échelle oscillerait sans fin.
    const previousZoom = i.style.zoom
    i.style.zoom = ""
    const natural = i.getBoundingClientRect().width
    i.style.zoom = previousZoom
    if (!natural) return
    setFit((f) => {
      const scaleFor = (width: number) => Math.min(1, Math.floor((available / width) * 100) / 100)
      let next: { compact: boolean; scale: number }
      if (!f.compact) {
        fullWidth.current = natural
        next = natural * minScale <= available ? { compact: false, scale: scaleFor(natural) } : { compact: true, scale: 1 }
      } else if (fullWidth.current !== null && fullWidth.current * minScale <= available) {
        // La place est revenue (rotation, fenêtre élargie) : retour au montant complet.
        next = { compact: false, scale: scaleFor(fullWidth.current) }
      } else {
        next = { compact: true, scale: scaleFor(natural) }
      }
      return next.compact === f.compact && Math.abs(next.scale - f.scale) < 0.01 ? f : next
    })
  }, [minScale])

  React.useLayoutEffect(measure)

  React.useEffect(() => {
    const o = outer.current
    if (!o || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => measure())
    observer.observe(o)
    return () => observer.disconnect()
  }, [measure])

  const value = React.useMemo(() => ({ compact: fit.compact, register }), [fit.compact, register])

  return (
    <FitContext.Provider value={value}>
      <span
        ref={outer}
        data-slot="fit-text"
        data-fit-compact={fit.compact || undefined}
        // contain: inline-size — la largeur vient du conteneur, jamais du texte
        // (un long nombre n'élargit pas sa colonne de grille).
        className={cn("block min-w-0 max-w-full overflow-x-clip whitespace-nowrap [contain:inline-size]", className)}
      >
        <span
          ref={inner}
          className="inline-block whitespace-nowrap"
          style={fit.scale !== 1 ? { zoom: fit.scale } : undefined}
        >
          {children}
        </span>
      </span>
    </FitContext.Provider>
  )
}

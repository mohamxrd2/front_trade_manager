"use client"

import { useSyncExternalStore } from "react"
import { Toaster } from "sonner"

/**
 * Point de rupture « téléphone » de sonner (styles.css : max-width 600px) :
 * en dessous, les toasts prennent toute la largeur.
 */
const PHONE_QUERY = "(max-width: 600px)"

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(PHONE_QUERY)
  mql.addEventListener("change", onChange)
  return () => mql.removeEventListener("change", onChange)
}

const isPhone = () => window.matchMedia(PHONE_QUERY).matches

/**
 * Toasts de l'app. Sur téléphone, en HAUT de l'écran : en bas, ils
 * recouvraient la barre du panier (« Encaisser ») et la barre d'onglets.
 * Ordinateur et tablette : inchangé (en bas à droite).
 */
export function AppToaster() {
  const phone = useSyncExternalStore(subscribe, isPhone, () => false)
  return <Toaster position={phone ? "top-center" : "bottom-right"} richColors />
}

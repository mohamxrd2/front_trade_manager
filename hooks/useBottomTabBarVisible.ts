'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'
import { getTabs, isTabBarHidden } from '@/lib/tabs'

/**
 * La barre d'onglets du bas est-elle affichée sur cette page ? Même règle que
 * BottomTabBar : page d'un des onglets de l'utilisateur (ex. « Vente » du
 * caissier = /wallet/new) ou page hors liste, et clavier fermé. Sert aux
 * pieds fixés en bas d'écran, qui doivent alors se poser au-dessus d'elle.
 */
export function useBottomTabBarVisible(): boolean {
  const pathname = usePathname()
  const { user } = useAuth()
  const keyboardOpen = useKeyboardOpen()
  const tabs = React.useMemo(() => getTabs(user), [user])
  return !isTabBarHidden(pathname, tabs) && !keyboardOpen
}

"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Rangée de filtres sur téléphone (Stock, Portefeuille) : UNE seule ligne,
 * défilable horizontalement (barre de défilement masquée), au lieu de passer à
 * la ligne. Les chips gardent leur taille ; le léger retrait (p-0.5/-m-0.5)
 * évite de rogner l'anneau de focus.
 */
function FilterRow({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      data-slot="waelly-filter-row"
      className={cn(
        "-m-0.5 flex items-center gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
    >
      {children}
    </div>
  )
}

export { FilterRow }

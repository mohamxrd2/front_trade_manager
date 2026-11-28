/**
 * Défilement minimal d'un conteneur pour qu'un élément y soit entièrement
 * visible (avec une marge), sans toucher au défilement de la page — à la
 * différence de element.scrollIntoView(), qui fait aussi défiler la fenêtre.
 *
 * Positions en px dans le contenu du conteneur. Renvoie le nouveau scrollTop
 * (inchangé si l'élément est déjà visible).
 */
export function scrollTopToReveal({
  scrollTop,
  viewHeight,
  itemTop,
  itemBottom,
  margin = 8,
}: {
  scrollTop: number
  viewHeight: number
  itemTop: number
  itemBottom: number
  margin?: number
}): number {
  if (itemTop - margin < scrollTop) return Math.max(0, itemTop - margin)
  if (itemBottom + margin > scrollTop + viewHeight) {
    // Élément plus haut que la zone visible : on aligne son haut.
    if (itemBottom - itemTop + 2 * margin > viewHeight) return Math.max(0, itemTop - margin)
    return itemBottom + margin - viewHeight
  }
  return scrollTop
}

/** Fait défiler `container` (s'il défile) pour révéler `el`. */
export function revealInContainer(el: HTMLElement, container: HTMLElement, margin = 8): void {
  if (container.scrollHeight <= container.clientHeight) return
  const c = container.getBoundingClientRect()
  const r = el.getBoundingClientRect()
  const itemTop = r.top - c.top + container.scrollTop
  const next = scrollTopToReveal({
    scrollTop: container.scrollTop,
    viewHeight: container.clientHeight,
    itemTop,
    itemBottom: itemTop + r.height,
    margin,
  })
  if (next !== container.scrollTop) container.scrollTop = next
}

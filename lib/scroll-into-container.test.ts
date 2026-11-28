import { describe, expect, it } from 'vitest'

import { scrollTopToReveal } from './scroll-into-container'

describe('scrollTopToReveal', () => {
  const view = { scrollTop: 0, viewHeight: 300, margin: 8 }
  it('ne bouge pas si le lien est déjà visible', () => {
    expect(scrollTopToReveal({ ...view, itemTop: 100, itemBottom: 144 })).toBe(0)
  })
  it('descend juste assez pour un lien en bas de la liste', () => {
    expect(scrollTopToReveal({ ...view, itemTop: 400, itemBottom: 444 })).toBe(444 + 8 - 300)
  })
  it('remonte pour un lien au-dessus de la zone visible', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 200, itemTop: 100, itemBottom: 144 })).toBe(92)
  })
  it('ne descend jamais sous 0', () => {
    expect(scrollTopToReveal({ ...view, scrollTop: 20, itemTop: 2, itemBottom: 40 })).toBe(0)
  })
  it('aligne le haut d’un élément plus grand que la zone visible', () => {
    expect(scrollTopToReveal({ ...view, itemTop: 500, itemBottom: 900 })).toBe(492)
  })
})

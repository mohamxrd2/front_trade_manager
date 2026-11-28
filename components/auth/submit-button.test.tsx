import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { SubmitButton } from './submit-button'

const classesOf = (html: string) => (html.match(/class="([^"]+)"/)?.[1] ?? '').split(' ')

describe('SubmitButton', () => {
  // Régression : sur l'onboarding mobile, le bouton (display:flex dans un
  // bloc) prenait la largeur de son texte, « Continuer » collé à gauche.
  it('pleine largeur par défaut', () => {
    const html = renderToStaticMarkup(<SubmitButton isSubmitting={false} idleLabel="Continuer" busyLabel="…" />)
    expect(classesOf(html)).toContain('w-full')
  })

  it('les boutons ordinateur de l\'onboarding gardent leur largeur (w-auto remplace w-full)', () => {
    const html = renderToStaticMarkup(
      <SubmitButton isSubmitting={false} idleLabel="Continuer" busyLabel="…" className="h-[50px] w-auto px-[26px]" />
    )
    const classes = classesOf(html)
    expect(classes).toContain('w-auto')
    expect(classes).not.toContain('w-full')
  })
})

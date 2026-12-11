import { ImageResponse } from 'next/og'

import type { AppLanguage } from '@/lib/i18n/current-language'
import { resolveInitialLanguage } from '@/lib/i18n/resolve-initial-language'

export const runtime = 'edge'
export const alt = 'Waelly — Gérez stock, ventes et factures de votre commerce' // i18n:allow — export statique évalué au chargement du module (pas de requête disponible), le rendu réel plus bas est bien bilingue
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

const TAGLINE: Record<AppLanguage, string> = {
  fr: 'Gérez stock, ventes et factures de votre commerce',
  en: 'Manage your inventory, sales and invoices',
}

// Plus Jakarta Sans (police du site et du logo) : TTF, le moteur de rendu ne lit pas le WOFF2 de
// next/font. Fichiers dans assets/fonts/ (licence OFL, assets/fonts/OFL-PlusJakartaSans.txt).
const jakartaBold = fetch(new URL('../assets/fonts/PlusJakartaSans-Bold.ttf', import.meta.url)).then((r) => r.arrayBuffer())
const jakartaExtraBold = fetch(new URL('../assets/fonts/PlusJakartaSans-ExtraBold.ttf', import.meta.url)).then((r) => r.arrayBuffer())

export default async function OpengraphImage() {
  const [bold, extraBold] = await Promise.all([jakartaBold, jakartaExtraBold])
  const language = await resolveInitialLanguage()
  const tagline = TAGLINE[language]
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 32,
          // bg-hero (cartes « Solde ») : même univers que l'icône et l'écran de démarrage.
          background: 'radial-gradient(120% 90% at 100% 100%, #3a3af0 0%, #1717a0 35%, #0a0a4a 70%, #06062a 100%)',
          fontFamily: 'Plus Jakarta Sans',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <div
            style={{
              width: 88,
              height: 88,
              borderRadius: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: 48,
              // Icône de l'app : « W » blanc sur bg-hero, détachée du fond par un liseré clair.
              background: 'radial-gradient(120% 90% at 100% 100%, #3a3af0 0%, #1717a0 35%, #0a0a4a 70%, #06062a 100%)',
              border: '2px solid rgba(255, 255, 255, 0.22)',
            }}
          >
            W
          </div>
          <div style={{ display: 'flex', color: '#FFFFFF', fontWeight: 800, fontSize: 64, letterSpacing: '-0.02em' }}>
            Waelly
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            maxWidth: 820,
            textAlign: 'center',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: 36,
            lineHeight: 1.3,
          }}
        >
          {tagline}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Plus Jakarta Sans', data: bold, weight: 700, style: 'normal' },
        { name: 'Plus Jakarta Sans', data: extraBold, weight: 800, style: 'normal' },
      ],
    }
  )
}

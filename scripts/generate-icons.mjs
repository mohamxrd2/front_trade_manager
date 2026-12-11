// Icônes du site (favicon, onglet, écran d'accueil iOS, PWA) — mêmes que l'icône de l'app
// mobile (version « A », MOBILE-DECISIONS §26 du dépôt mobile) : « W » blanc, Plus Jakarta Sans
// ExtraBold, sur le dégradé bg-hero (--background-image-hero) des cartes « Solde ».
//
//   node scripts/generate-icons.mjs
//
// Écrit app/icon.svg, app/apple-icon.png, app/favicon.ico, public/icon-192.png,
// public/icon-512.png, public/icon-512-maskable.png. Le contour du « W » vient de la police
// (fontTools, placé comme le Text('W') de l'app : 56 % de la hauteur, centré) ; la version
// « maskable » le réduit à 80 % pour rester dans la zone sûre des masques ronds.
import fs from 'node:fs'
import sharp from 'sharp'

const W_FULL = 'M334.2 746.7 222.4 319.5H318.8L403 677.3H377.2L466.1 319.5H557.9L646.8 677.3H621L705.2 319.5H801.6L689.8 746.7H586.5L497.1 402.6H526.9L437.5 746.7Z'
const W_MASKABLE = 'M369.8 699.7 280.3 358H357.4L424.8 644.2H404.2L475.3 358H548.7L619.8 644.2H599.2L666.6 358H743.7L654.2 699.7H571.6L500.1 424.5H523.9L452.4 699.7Z'

/** bg-hero : radial-gradient(120% 90% at 100% 100%, #3a3af0 0%, #1717a0 35%, #0a0a4a 70%, #06062a 100%). */
const HERO = `<radialGradient id="hero" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(1024 1024) scale(1228.8 921.6)">
    <stop offset="0" stop-color="#3a3af0"/><stop offset="0.35" stop-color="#1717a0"/><stop offset="0.7" stop-color="#0a0a4a"/><stop offset="1" stop-color="#06062a"/>
  </radialGradient>`

/**
 * rounded : coins arrondis (onglet, PWA « any ») ; plein cadre pour iOS et « maskable » (le système découpe).
 * darkRing : favicon SVG seulement — liseré clair autour du carré dans les onglets sombres
 * (prefers-color-scheme: dark), sinon le bleu nuit se perd sur un onglet foncé. Les PNG n'en ont pas.
 */
const svg = ({ rounded, path, darkRing = false }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
  <defs>
  ${HERO}
  </defs>${darkRing ? `
  <style>.ring{stroke:none}@media (prefers-color-scheme: dark){.ring{stroke:rgba(255,255,255,.55)}}</style>` : ''}
  <rect width="1024" height="1024"${rounded ? ' rx="230"' : ''} fill="url(#hero)"/>${darkRing ? `
  <rect class="ring" x="28" y="28" width="968" height="968" rx="204" fill="none" stroke-width="56"/>` : ''}
  <path d="${path}" fill="#ffffff"/>
</svg>
`

const icon = svg({ rounded: true, path: W_FULL })
const square = svg({ rounded: false, path: W_FULL })
const maskable = svg({ rounded: false, path: W_MASKABLE })

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png().toBuffer()

/** favicon.ico : PNG 16, 32 et 48 dans un conteneur ICO. */
async function ico(source, sizes) {
  const images = await Promise.all(sizes.map((s) => png(source, s)))
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((img, i) => {
    const e = 6 + 16 * i
    header.writeUInt8(sizes[i] % 256, e)
    header.writeUInt8(sizes[i] % 256, e + 1)
    header.writeUInt16LE(1, e + 4)
    header.writeUInt16LE(32, e + 6)
    header.writeUInt32LE(img.length, e + 8)
    header.writeUInt32LE(offset, e + 12)
    offset += img.length
  })
  return Buffer.concat([header, ...images])
}

fs.writeFileSync('app/icon.svg', svg({ rounded: true, path: W_FULL, darkRing: true }))
fs.writeFileSync('app/apple-icon.png', await png(square, 180))
fs.writeFileSync('app/favicon.ico', await ico(icon, [16, 32, 48]))
fs.writeFileSync('public/icon-192.png', await png(icon, 192))
fs.writeFileSync('public/icon-512.png', await png(icon, 512))
fs.writeFileSync('public/icon-512-maskable.png', await png(maskable, 512))
console.log('icônes écrites')

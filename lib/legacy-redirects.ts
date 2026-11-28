/**
 * Anciennes URL conservées en redirection (lues par `next.config.ts`).
 *
 * Toujours ici, jamais via `redirect()` dans un `page.tsx` : voir
 * lib/legacy-redirects.test.ts.
 */
export const LEGACY_REDIRECTS: { source: string; destination: string; permanent: boolean }[] = [
  // « Collaborateurs » renommé en « Équipe » (chantier « Équipe » étape 3, §1).
  { source: '/collaborators', destination: '/team', permanent: true },
  // « Mes ventes » : même page que le Portefeuille du gérant, filtrée côté serveur.
  { source: '/my-sales', destination: '/wallet', permanent: false },
]

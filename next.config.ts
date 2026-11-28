import type { NextConfig } from "next";

import { mediaRemotePatterns } from "./lib/media/remote-hosts";
import { LEGACY_REDIRECTS } from "./lib/legacy-redirects";

const nextConfig: NextConfig = {
  // Anciennes URL : redirigées par le serveur AVANT tout rendu. Un
  // `redirect()` dans une page du groupe (dashboard) arrive trop tard (la
  // réponse 200 est déjà partie, le layout est un composant client) : Next le
  // rejoue côté client pendant l'hydratation et son Router plante (React #310,
  // « Rendered more hooks than during the previous render »).
  async redirects() {
    return LEGACY_REDIRECTS
  },
  experimental: {
    // Cache du routeur client : revenir sur une page récemment visitée ne
    // redemande pas le payload de route au serveur (navigation instantanée,
    // les données elles-mêmes restant servies par le cache TanStack Query).
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
  images: {
    // Bucket R2, API locale, avatars Google/Facebook — voir lib/media/remote-hosts.ts.
    remotePatterns: mediaRemotePatterns(),
  },
};

export default nextConfig;

import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/contexts/AuthContext";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { LanguageProvider } from "@/lib/i18n/context/LanguageContext";
import type { AppLanguage } from "@/lib/i18n/current-language";
import { resolveInitialLanguage } from "@/lib/i18n/resolve-initial-language";
import { Toaster } from "sonner";
import { Providers } from "@/app/providers";
import { StaleClientListener } from "@/components/stale-client-listener";
import { AccountMismatchListener } from "@/components/account-mismatch-listener";
import { SessionSwitchListener } from "@/components/session-switch-listener";
import { WebVitalsReporter } from "@/components/web-vitals-reporter";

// Polices auto-hébergées par next/font (WOFF2). Plus Jakarta Sans en
// version VARIABLE : un seul fichier pour les graisses 400 à 800 au lieu de
// cinq. Geist Mono (montants, codes) n'apparaît que sur quelques écrans :
// pas de préchargement.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
});

const SITE_METADATA: Record<AppLanguage, { title: string; description: string; keywords: string }> = {
  fr: {
    title: "Waelly — Gérez stock, ventes et factures de votre commerce",
    description:
      "Waelly gère votre stock, vos ventes et vos factures depuis une seule application, sur téléphone comme sur ordinateur.",
    keywords: "gestion de stock, gestion commerciale, factures PDF, ventes, dépenses, Afrique francophone, FCFA",
  },
  en: {
    title: "Waelly — Manage your inventory, sales and invoices",
    description:
      "Waelly manages your inventory, sales and invoices from a single app, on phone and on computer.",
    keywords: "inventory management, business management, PDF invoices, sales, expenses, French-speaking Africa, FCFA",
  },
}

export async function generateMetadata(): Promise<Metadata> {
  const language = await resolveInitialLanguage()
  const { title, description, keywords } = SITE_METADATA[language]

  return {
    title,
    description,
    keywords,
    openGraph: {
      title,
      description,
      type: "website",
      locale: language === "en" ? "en_US" : "fr_FR",
      siteName: "Waelly",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  }
}

// Barre d'état / barre d'adresse de la couleur du fond de l'appli (et non
// un violet fixe) : elle se fond dans la page, en clair comme en sombre.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F3F3F7" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B16" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Lu une seule fois ici (Server Component) : le premier rendu — serveur
  // ET client à l'hydratation — affiche directement la bonne langue, sans
  // clignotement (<html lang> correct dès le départ, LanguageProvider
  // n'a pas besoin d'un état "mounted" transitoire différent du serveur).
  const initialLanguage = await resolveInitialLanguage();

  return (
    // Variables de police sur <html> (pas <body>) : la police par défaut de
    // Tailwind (--default-font-family = var(--font-jakarta), …) se calcule
    // sur :root — posées sur <body>, --font-jakarta y était indéfinie et tout
    // le site retombait sur la police système (SF Pro, Roboto, Segoe UI).
    <html lang={initialLanguage} className={`${geistMono.variable} ${jakarta.variable}`} suppressHydrationWarning>
      <head>
        <script
          // Anti-FOUC : rendu une seule fois côté serveur (Server Component,
          // jamais re-rendu côté client), donc pas de warning React 19 sur
          // les <script> rencontrés pendant un rendu client.
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme')||'system';var r=t==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;var root=document.documentElement;if(r==='dark'){root.classList.add('dark');}root.style.colorScheme=r;}catch(e){}})();",
          }}
        />
      </head>
      <body
        className="antialiased"
      >

        <ThemeProvider>
          <AuthProvider>
            <SettingsProvider>
              <LanguageProvider initialLanguage={initialLanguage}>
                <Providers>
                  {children}
                  <Toaster position="bottom-right" richColors />
                  <StaleClientListener />
                  <AccountMismatchListener />
                  <SessionSwitchListener />
                  <WebVitalsReporter />
                </Providers>
              </LanguageProvider>
            </SettingsProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

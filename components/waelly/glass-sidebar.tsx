"use client"

import { MediaImage } from '@/components/media/media-image'
import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  Bell,
  FileText,
  Home,
  LogOut,
  Package,
  Plus,
  Settings,
  ShoppingCart,
  Users,
  Wallet,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { revealInContainer } from "@/lib/scroll-into-container"
import { useTranslation } from "@/lib/i18n/hooks/useTranslation"
import { usePermissions } from "@/hooks/usePermissions"
import { roleLabelKey } from "@/lib/permissions/role-labels"
import { isRouteAllowed } from "@/lib/permissions/route-permissions"
import { homeRouteForUser } from "@/lib/permissions/home-route"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

/**
 * Menu latéral en verre (ordinateur, ≥ 1024px) — reprend
 * design/maquettes/ordinateur/WebSidebar.dc.html à l'identique.
 */
interface GlassSidebarNavItem {
  href: string
  /** Clé de traduction (nav.*), pas le texte directement — résolu au rendu via t(). */
  labelKey: string
  icon: LucideIcon
  badge?: { count: number; tone: "danger" | "brand" }
  /** Permission requise pour voir cet item — absent = toujours visible (ex. Accueil, Notifications, Paramètres). */
  permission?: string
}

// "Mes ventes" n'apparaît que pour un membre SANS wallet.view_balance (le
// propriétaire/gérant ont déjà /wallet) — même logique que lib/tabs.ts.
export const ACTIVITY_ITEMS: GlassSidebarNavItem[] = [
  { href: "/dashboard", labelKey: "nav.dashboard", icon: Home },
  { href: "/wallet", labelKey: "nav.mySales", icon: ShoppingCart },
  { href: "/products", labelKey: "nav.stock", icon: Package, permission: "stock.view" },
  { href: "/wallet", labelKey: "nav.wallet", icon: Wallet, permission: "wallet.view_balance" },
  { href: "/invoices", labelKey: "nav.invoices", icon: FileText, permission: "invoices.view" },
  { href: "/clients", labelKey: "nav.clients", icon: Users, permission: "invoices.view" },
  { href: "/analytics", labelKey: "nav.analytics", icon: BarChart3, permission: "analytics.view" },
]

export const ACCOUNT_ITEMS: GlassSidebarNavItem[] = [
  { href: "/team", labelKey: "nav.team", icon: Users, permission: "team.manage" },
  { href: "/notifications", labelKey: "nav.notifications", icon: Bell },
  { href: "/settings", labelKey: "nav.settings", icon: Settings },
]

/**
 * Entrées du menu réellement affichées :
 * - « Mes opérations » seulement pour qui n'a PAS le Portefeuille complet
 *   (même logique que lib/tabs.ts) — les deux pointent vers /wallet ;
 * - la permission propre à l'entrée (ex. « Portefeuille » : wallet.view_balance) ;
 * - ET la garde des routes : jamais un lien vers une page refusée ;
 * - jamais deux entrées vers la même page.
 */
export function visibleNavItems(items: GlassSidebarNavItem[], can: (permission: string) => boolean): GlassSidebarNavItem[] {
  const hasWallet = can("wallet.view_balance")
  const seen = new Set<string>()
  return items.filter((item) => {
    if (item.labelKey === "nav.mySales" && (hasWallet || !(can("sales.view_own") || can("sales.view_all")))) return false
    if (item.permission && !can(item.permission)) return false
    if (!isRouteAllowed(item.href, can)) return false
    if (seen.has(item.href)) return false
    seen.add(item.href)
    return true
  })
}

interface GlassSidebarUser {
  initials: string
  name: string
  company?: string
  /** Photo de profil de l'utilisateur connecté — prioritaire sur le logo. */
  photoUrl?: string | null
  /** Logo entreprise (Paramètres > Entreprise ou onboarding, étape 2) — affiché à la place des initiales quand il n'y a pas de photo. */
  logoUrl?: string | null
  /** Rôle du membre connecté — `null`/absent pour le propriétaire (badge "role" masqué, voir plus bas). */
  role?: string | null
}

interface GlassSidebarProps {
  user: GlassSidebarUser
  stockAlerts?: number
  unreadNotifications?: number
  onLogout?: () => void
  className?: string
}

function NavLink({
  item,
  active,
  label,
}: {
  item: GlassSidebarNavItem
  active: boolean
  label: string
}) {
  const Icon = item.icon

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 flex-1 basis-[200px] items-center gap-3 rounded-2xl px-3 text-sm short:min-h-9",
        active ? "glass-active" : "font-semibold text-ink-2"
      )}
    >
      <Icon className="size-5" strokeWidth={1.8} />
      {label}
      {item.badge ? (
        <span
          className={cn(
            "ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold",
            item.badge.tone === "danger"
              ? "bg-danger-dot text-white"
              : "bg-brand-100 text-brand-700"
          )}
        >
          {item.badge.count}
        </span>
      ) : null}
    </Link>
  )
}

function GlassSidebar({
  user,
  stockAlerts,
  unreadNotifications,
  onLogout,
  className,
}: GlassSidebarProps) {
  const pathname = usePathname()
  const { t } = useTranslation()
  const { can, role, isOwner, permissions } = usePermissions()
  // Logo → accueil du rôle (le gestionnaire de stock n'a pas de tableau de bord).
  const homeHref = homeRouteForUser({ is_owner: isOwner, role, permissions })
  const isActive = (href: string) => pathname === href || pathname?.startsWith(`${href}/`)
  const [logoutDialogOpen, setLogoutDialogOpen] = React.useState(false)
  const asideRef = React.useRef<HTMLElement>(null)
  const navRef = React.useRef<HTMLElement>(null)

  // Lien actif toujours visible : si la liste défile (petite hauteur) et
  // qu'il est en dessous, on la fait défiler jusqu'à lui — la liste seule,
  // ou tout le menu sous ~600 px (very-short), jamais la page.
  React.useEffect(() => {
    const nav = navRef.current
    const aside = asideRef.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!nav || !aside || !active) return
    revealInContainer(active, nav.scrollHeight > nav.clientHeight ? nav : aside)
  }, [pathname])

  const canSell = can("sales.create")

  const activityItems = visibleNavItems(ACTIVITY_ITEMS, can)
    .map((item) =>
      item.href === "/products" && stockAlerts
        ? { ...item, badge: { count: stockAlerts, tone: "danger" as const } }
        : item
    )
  const accountItems = visibleNavItems(ACCOUNT_ITEMS, can).map((item) =>
    item.href === "/notifications" && unreadNotifications
      ? { ...item, badge: { count: unreadNotifications, tone: "danger" as const } }
      : item
  )

  return (
    // Colonne : logo et « Nouvelle vente » en haut, bloc profil en bas, fixes ;
    // seule la liste des liens défile quand la hauteur manque (max-h-full :
    // le menu garde la hauteur de son contenu quand il y a la place). Sous
    // ~600 px (very-short), c'est tout le menu qui défile, bloc du bas compris,
    // pour ne jamais réduire la liste à rien. Sous ~760 px (short) : compact.
    <aside
      ref={asideRef}
      aria-label={t('nav.menu')}
      data-slot="waelly-glass-sidebar"
      className={cn(
        "glass-panel hidden max-h-full w-full flex-col gap-4.5 overflow-hidden rounded-hero p-3.5 lg:flex",
        "short:gap-3 short:p-2.5 very-short:overflow-y-auto very-short:scrollbar-thin",
        className
      )}
    >
      <Link href={homeHref} className="flex shrink-0 items-center gap-2.5 px-2">
        <span className="flex size-[38px] items-center justify-center rounded-xl bg-hero text-[19px] font-extrabold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.2)] short:size-8 short:text-base">
          W
        </span>
        <span className="text-xl font-extrabold tracking-tight text-ink short:text-lg">
          Waelly
        </span>
      </Link>

      {canSell ? (
        <Link
          href="/wallet/new?type=sale"
          className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-full bg-button text-sm font-bold text-white shadow-button short:min-h-10"
        >
          <Plus className="size-[18px]" strokeWidth={2.2} />
          {t('nav.newSale')}
        </Link>
      ) : null}

      <nav
        ref={navRef}
        aria-label={t('nav.mainNav')}
        className="scrollbar-thin -mr-1 flex min-h-0 flex-initial flex-wrap content-start gap-0.5 overflow-y-auto overflow-x-hidden pr-1 very-short:shrink-0 very-short:overflow-visible"
      >
        <span className="basis-full px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide text-subtle short:pt-0.5">
          {t('nav.activitySection')}
        </span>
        {activityItems.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href)} label={t(item.labelKey)} />
        ))}

        <span className="basis-full px-3 pb-1 pt-3.5 text-[11px] font-bold uppercase tracking-wide text-subtle short:pt-2">
          {t('nav.accountSection')}
        </span>
        {accountItems.map((item) => (
          <NavLink key={item.href} item={item} active={isActive(item.href)} label={t(item.labelKey)} />
        ))}
      </nav>

      <div className="glass flex shrink-0 items-center gap-2.5 rounded-tile p-3 short:p-2">
        <MediaImage
          src={user.photoUrl || user.logoUrl}
          alt=""
          sizes="40px"
          className="size-10 shrink-0 rounded-full short:size-8 bg-gradient-to-br from-brand-400 to-brand-700 text-sm font-bold text-white"
          fallback={user.initials}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="flex items-center gap-1.5 truncate text-sm font-bold text-ink">
            <span className="truncate">{user.name}</span>
            {/* "Koffi · Caissier" — badge de rôle, absent pour le propriétaire (section 6 du chantier "Équipe"). */}
            {user.role ? (
              <span className="shrink-0 text-xs font-semibold text-subtle">· {t(roleLabelKey(user.role))}</span>
            ) : null}
          </span>
          {user.company ? (
            <span className="truncate text-xs text-subtle">{user.company}</span>
          ) : null}
        </span>
        <button
          type="button"
          onClick={() => setLogoutDialogOpen(true)}
          aria-label={t('nav.logout')}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink-3 short:size-9"
        >
          <LogOut className="size-[18px]" strokeWidth={1.9} />
        </button>
      </div>

      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('nav.logoutConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('nav.logoutConfirmDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setLogoutDialogOpen(false)
                onLogout?.()
              }}
            >
              {t('nav.logout')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}

export { GlassSidebar }
export type { GlassSidebarProps, GlassSidebarUser, GlassSidebarNavItem }

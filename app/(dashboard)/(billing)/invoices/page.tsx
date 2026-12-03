'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import dayjs from 'dayjs'
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertCircle, Download, Loader2, Plus, Search, Users } from 'lucide-react'

import {
  getInvoiceDashboard,
  getInvoices,
  getInvoicesStrict,
  getInvoiceById,
  updateInvoiceStatus,
  duplicateInvoice,
  deleteInvoice,
  getInvoicePdfBlob,
  shareInvoicePdf,
  type Invoice,
  type InvoiceDashboardStats,
  type InvoiceStatus,
} from '@/lib/services/invoices'
import { invalidateInvoices } from '@/lib/invalidate'
import { keys } from '@/lib/query-keys'
import { usePermissions } from '@/hooks/usePermissions'
import { isRouteAllowed } from '@/lib/permissions/route-permissions'
import { exportToExcel } from '@/lib/utils/export'
import { getInvoiceStatusDisplay } from '@/components/invoices/invoice-status'
import { InvoicePreviewCard } from '@/components/invoices/invoice-preview-card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button, Card, FilterChips, Pagination, StatusBadge } from '@/components/waelly'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue'
import { formatNumber, formatDate } from '@/lib/i18n/format'
import type { AppLanguage } from '@/lib/i18n/current-language'

const PAGE_SIZE = 10
const EMPTY_INVOICES: Invoice[] = []

/** Nombre et montant total des brouillons (toutes pages confondues). */
async function fetchDraftStats(): Promise<{ count: number; total: number }> {
  try {
    let currentPage = 1
    let count = 0
    let total = 0
    for (;;) {
      const { invoices: drafts, pages } = await getInvoices({ status: 'draft', page: currentPage, per_page: 100 })
      count += drafts.length
      total += drafts.reduce((sum, inv) => sum + Number(inv.total), 0)
      if (currentPage >= pages) break
      currentPage += 1
    }
    return { count, total }
  } catch {
    return { count: 0, total: 0 }
  }
}

const formatAmount = (value: number, language: AppLanguage): string =>
  formatNumber(value, language, { minimumFractionDigits: 0, maximumFractionDigits: 0 })

const initials = (name: string): string => (name.trim() ? name.trim().slice(0, 2).toUpperCase() : 'NA')

const AVATAR_TINTS = [
  { bg: 'bg-brand-100', text: 'text-brand-600' },
  { bg: 'bg-info-bg', text: 'text-info' },
  { bg: 'bg-warning-bg', text: 'text-warning' },
  { bg: 'bg-success-bg', text: 'text-success-strong' },
  { bg: 'bg-danger-bg', text: 'text-danger-strong' },
]

type FilterValue = 'all' | 'draft' | 'unpaid' | 'paid'

function buildFilters(t: ReturnType<typeof useTranslation>['t']): { value: FilterValue; label: string }[] {
  return [
    { value: 'all', label: t('invoices.list.filterAll') },
    { value: 'draft', label: t('invoices.list.drafts') },
    { value: 'unpaid', label: t('invoices.list.filterSent') },
    { value: 'paid', label: t('invoices.list.filterPaid') },
  ]
}

/**
 * Factures — reprend design/maquettes/ordinateur/Web-Factures.dc.html
 * (≥ 1024px) et design/maquettes/mobile/Factures.dc.html (< 768px).
 * Remplace InvoiceDashboardCards/InvoiceFilters/InvoiceTable/
 * InvoiceStatusBadge/DeleteInvoiceButton (orphelins après ce remplacement).
 *
 * Écarts / choix assumés :
 * - Le bouton "Supprimer" n'apparaît dans aucune des deux maquettes (grille
 *   à 3 boutons : PDF / Dupliquer / Marquer payée-Envoyer) : retiré de cet
 *   écran. La suppression existe toujours côté API (deleteInvoice) si vous
 *   voulez qu'elle revienne quelque part.
 * - "PDF" réutilise le PDF déjà généré côté backend (getInvoicePdfBlob, déjà
 *   utilisé par /invoices/[id]) plutôt que html2pdf.js : un rendu serveur
 *   fidèle au thème existe déjà et fonctionne, pas de raison d'en construire
 *   un second moins fiable (texte raster, sauts de page approximatifs).
 * - "Payé ce mois" n'affiche pas de compteur ni de "↑ 14 %" : l'API ne
 *   fournit ni un total de factures payées CE MOIS (filtre de date du
 *   backend = date d'émission, pas date de paiement) ni de comparaison avec
 *   le mois précédent.
 */
export default function InvoicesPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t, language } = useTranslation()
  // Comptable (invoices.view seul) : consultation uniquement.
  const { can } = usePermissions()
  const canManageInvoices = can('invoices.manage')
  const canExport = can('exports.download')
  const FILTERS = React.useMemo(() => buildFilters(t), [t])
  const selectedId = searchParams.get('id')
  const clientFilter = searchParams.get('client')

  const queryClient = useQueryClient()

  const [statusFilter, setStatusFilter] = React.useState<FilterValue>('all')
  const [search, setSearch] = React.useState('')
  // La liste n'est rechargée que 300 ms après la dernière frappe.
  const debouncedSearch = useDebouncedValue(search, 300)
  const [page, setPage] = React.useState(1)

  const [statusChanging, setStatusChanging] = React.useState(false)
  const [duplicating, setDuplicating] = React.useState(false)
  const [generatingPdf, setGeneratingPdf] = React.useState(false)
  const [sharing, setSharing] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)

  // Données servies par le cache TanStack Query (clés keys.invoices.*) :
  // revenir sur la page affiche aussitôt les dernières données, rafraîchies
  // en arrière-plan ; invalidateInvoices() suffit après une modification.
  const statsQuery = useQuery({ queryKey: keys.invoices.dashboard(), queryFn: getInvoiceDashboard })
  const stats: InvoiceDashboardStats | null = statsQuery.data ?? null
  const loadingStats = statsQuery.isLoading

  const { data: draftStats = { count: 0, total: 0 } } = useQuery({
    queryKey: [...keys.invoices.all, 'draft-stats'],
    queryFn: fetchDraftStats,
  })

  const { data: allCount = 0 } = useQuery({
    queryKey: [...keys.invoices.all, 'count'],
    queryFn: async () => (await getInvoices({ per_page: 1 })).total,
  })

  const listParams = {
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: debouncedSearch.trim() || undefined,
    client_id: clientFilter || undefined,
    page,
    per_page: PAGE_SIZE,
  }
  const invoicesQuery = useQuery({
    queryKey: keys.invoices.list(listParams),
    queryFn: () => getInvoicesStrict(listParams),
    // Changement de page ou de filtre : l'ancienne liste reste affichée
    // jusqu'à l'arrivée de la nouvelle (pas de retour au squelette).
    placeholderData: keepPreviousData,
  })
  const invoices = invoicesQuery.data?.invoices ?? EMPTY_INVOICES
  const totalCount = invoicesQuery.data?.total ?? 0
  const loadingInvoices = invoicesQuery.isLoading
  // Message traduit (celui de l'erreur est technique et pas traduit).
  const invoicesError = invoicesQuery.error ? t('invoices.list.loadInvoicesError') : null

  const mobileParams = {
    status: statusFilter === 'all' ? undefined : statusFilter,
    client_id: clientFilter || undefined,
    per_page: PAGE_SIZE,
  }
  const mobileQuery = useInfiniteQuery({
    queryKey: [...keys.invoices.all, 'mobile', mobileParams],
    queryFn: ({ pageParam }) => getInvoicesStrict({ ...mobileParams, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, all) => (all.length < last.pages ? all.length + 1 : undefined),
  })
  const mobileInvoices = React.useMemo(
    () => mobileQuery.data?.pages.flatMap((p) => p.invoices) ?? EMPTY_INVOICES,
    [mobileQuery.data]
  )
  const mobileTotal = mobileQuery.data?.pages[0]?.total ?? 0
  const mobileLoading = mobileQuery.isLoading
  const mobileLoadingMore = mobileQuery.isFetchingNextPage

  const selectedQuery = useQuery({
    queryKey: keys.invoices.detail(selectedId ?? ''),
    queryFn: () => getInvoiceById(selectedId as string),
    enabled: !!selectedId,
  })
  const selectedInvoice: Invoice | null = selectedId ? (selectedQuery.data ?? null) : null
  const loadingSelected = !!selectedId && selectedQuery.isLoading
  const setSelectedInvoice = (invoice: Invoice) =>
    queryClient.setQueryData(keys.invoices.detail(invoice.id), invoice)

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  React.useEffect(() => {
    setPage(1)
  }, [statusFilter, debouncedSearch])

  // Sélection par défaut : la première facture de la page courante, si
  // aucune n'est déjà choisie dans l'URL.
  React.useEffect(() => {
    if (!selectedId && invoices.length > 0) {
      router.replace(`/invoices?id=${invoices[0].id}`, { scroll: false })
    }
  }, [selectedId, invoices, router])

  const selectInvoice = (id: string) => {
    router.replace(`/invoices?id=${id}`, { scroll: false })
  }

  const refreshAfterMutation = () => queryClient.invalidateQueries({ queryKey: keys.invoices.all })

  const handleStatusChange = async (newStatus: InvoiceStatus) => {
    if (!selectedInvoice) return
    const previous = selectedInvoice
    setStatusChanging(true)
    // Mise à jour optimiste
    setSelectedInvoice({ ...previous, status: newStatus })
    try {
      const updated = await updateInvoiceStatus(previous.id, newStatus)
      setSelectedInvoice(updated)
      invalidateInvoices({ paid: newStatus === 'paid' })
      toast.success(newStatus === 'paid' ? t('invoices.detail.toastMarkedPaid') : t('invoices.detail.toastSent'))
      await refreshAfterMutation()
    } catch (err: unknown) {
      setSelectedInvoice(previous)
      const error = err as { status?: number; errors?: unknown; message?: string }
      if (error.status === 422 && Array.isArray(error.errors) && error.errors.length > 0) {
        error.errors.forEach((message) => toast.error(String(message)))
      } else {
        toast.error(error.message || t('invoices.detail.errorStatusUpdate'))
      }
    } finally {
      setStatusChanging(false)
    }
  }

  const handleDuplicate = async () => {
    if (!selectedInvoice) return
    setDuplicating(true)
    try {
      const copy = await duplicateInvoice(selectedInvoice.id)
      invalidateInvoices()
      toast.success(t('invoices.detail.toastDuplicated'))
      await refreshAfterMutation()
      selectInvoice(copy.id)
    } catch (err: unknown) {
      toast.error((err as Error).message || t('invoices.detail.errorDuplicate'))
    } finally {
      setDuplicating(false)
    }
  }

  // Suppression optimiste : la facture disparaît aussitôt des listes en
  // cache ; si le serveur refuse, invalidateQueries la fait revenir.
  const handleDeleteInvoice = async () => {
    if (!selectedInvoice) return
    const removed = selectedInvoice
    const withoutRemoved = (data: { invoices: Invoice[]; total: number; pages: number } | undefined) =>
      data && { ...data, invoices: data.invoices.filter((inv) => inv.id !== removed.id), total: Math.max(0, data.total - 1) }

    setDeleting(true)
    setDeleteDialogOpen(false)
    await queryClient.cancelQueries({ queryKey: keys.invoices.all })
    queryClient.setQueriesData({ queryKey: ['invoices', 'list'] }, withoutRemoved)
    queryClient.setQueriesData<{ pages: { invoices: Invoice[]; total: number; pages: number }[] }>(
      { queryKey: [...keys.invoices.all, 'mobile'] },
      (data) => data && { ...data, pages: data.pages.map((p) => withoutRemoved(p) ?? p) }
    )
    router.replace('/invoices', { scroll: false })

    try {
      const result = await deleteInvoice(removed.id)
      if (result.success) {
        toast.success(t('invoices.detail.toastDeletedShort'))
      } else {
        toast.error(result.message)
      }
    } catch (err: unknown) {
      toast.error((err as Error).message || t('invoices.detail.errorDelete'))
    } finally {
      invalidateInvoices()
      setDeleting(false)
    }
  }

  const handleDownloadPdf = async () => {
    if (!selectedInvoice) return
    setGeneratingPdf(true)
    try {
      const blob = await getInvoicePdfBlob(selectedInvoice.id, 'download')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `Facture-${selectedInvoice.invoice_number}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('invoices.detail.errorPdfGeneration'))
    } finally {
      setGeneratingPdf(false)
    }
  }

  const handleShare = async () => {
    if (!selectedInvoice) return
    setSharing(true)
    try {
      const result = await shareInvoicePdf(selectedInvoice.id, selectedInvoice.invoice_number, t('invoices.detail.shareTitle'))
      if (result.outcome === 'downloaded') {
        toast.success(t('invoices.detail.pdfDownloaded'))
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t('invoices.detail.shareFailed'))
    } finally {
      setSharing(false)
    }
  }

  const handleExport = async () => {
    try {
      let currentPage = 1
      let all: Invoice[] = []
      for (;;) {
        const { invoices: pageData, pages } = await getInvoices({
          status: statusFilter === 'all' ? undefined : statusFilter,
          search: search.trim() || undefined,
          client_id: clientFilter || undefined,
          page: currentPage,
          per_page: 100,
        })
        all = all.concat(pageData)
        if (currentPage >= pages) break
        currentPage += 1
      }
      if (all.length === 0) {
        toast.error(t('invoices.list.noExportData'))
        return
      }
      const colNumber = t('invoices.list.colNumber')
      const colClient = t('invoices.client')
      const colDate = t('invoices.date')
      const colStatus = t('invoices.list.colStatus')
      const colAmount = t('transactions.amount')
      const rows = all.map((inv) => ({
        [colNumber]: inv.invoice_number,
        [colClient]: inv.client?.name ?? '',
        [colDate]: dayjs(inv.issued_at).format('DD/MM/YYYY'),
        [colStatus]: getInvoiceStatusDisplay(inv, t).label,
        [colAmount]: `${formatAmount(Number(inv.total), language)} F`,
      }))
      await exportToExcel(rows, `waelly-factures-${dayjs().format('YYYY-MM')}`, t('invoices.title'))
      toast.success(t('invoices.list.exportGenerated'))
    } catch {
      toast.error(t('invoices.list.exportFailed'))
    }
  }

  const unpaidAmount = stats?.unpaid_amount ?? 0
  const unpaidCount = stats?.unpaid_count ?? 0
  const thisMonthTotal = stats?.this_month_total ?? 0

  const summaryCards = (
    <>
      <div className="flex flex-col gap-1.5 rounded-[24px] bg-[linear-gradient(150deg,#5B3FE6_0%,#7A5CF5_60%,#B7A4FF_100%)] p-5 text-white shadow-[0_14px_30px_rgba(91,63,230,0.28)]">
        <span className="text-sm text-[#F0ECFF]">{t('invoices.list.toCollect')}</span>
        <span className="text-[30px] font-bold tracking-[-0.02em]">{formatAmount(unpaidAmount, language)} F</span>
        <span className="text-[13px] text-[#F0ECFF]">
          {t('invoices.list.invoicesSentCount', { count: unpaidCount })}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 rounded-[24px] bg-surface p-5 shadow-card">
        <span className="text-sm text-subtle">{t('invoices.list.paidThisMonth')}</span>
        <span className="text-[30px] font-bold tracking-[-0.02em] text-success">{formatAmount(thisMonthTotal, language)} F</span>
      </div>
      <div className="flex flex-col gap-1.5 rounded-[24px] bg-surface p-5 shadow-card">
        <span className="text-sm text-subtle">{t('invoices.list.drafts')}</span>
        <span className="text-[30px] font-bold tracking-[-0.02em] text-ink">{draftStats.count}</span>
        <span className="text-[13px] text-subtle">{t('invoices.list.draftsInPrep', { amount: formatAmount(draftStats.total, language) })}</span>
      </div>
    </>
  )

  const previewActions = selectedInvoice ? (
    <div className={`grid gap-2 ${selectedInvoice.status === 'paid' || selectedInvoice.status === 'cancelled' ? 'grid-cols-3' : 'grid-cols-4'}`}>
      <button
        type="button"
        onClick={handleDownloadPdf}
        disabled={generatingPdf}
        className="flex min-h-[46px] items-center justify-center rounded-full border border-line-strong bg-surface text-[13px] font-bold text-ink disabled:opacity-60"
      >
        {generatingPdf ? <Loader2 className="size-4 animate-spin" /> : t('invoices.detail.pdfButton')}
      </button>
      <button
        type="button"
        onClick={handleShare}
        disabled={sharing}
        className="flex min-h-[46px] items-center justify-center rounded-full border border-line-strong bg-surface text-[13px] font-bold text-ink disabled:opacity-60"
      >
        {sharing ? <Loader2 className="size-4 animate-spin" /> : t('invoices.detail.shareButton')}
      </button>
      {canManageInvoices ? (
        <button
          type="button"
          onClick={handleDuplicate}
          disabled={duplicating}
          className="flex min-h-[46px] items-center justify-center rounded-full border border-line-strong bg-surface text-[13px] font-bold text-ink disabled:opacity-60"
        >
          {duplicating ? '…' : t('invoices.detail.duplicateButton')}
        </button>
      ) : null}
      {!canManageInvoices ? null : selectedInvoice.status === 'draft' ? (
        <button
          type="button"
          onClick={() => handleStatusChange('unpaid')}
          disabled={statusChanging}
          className="flex min-h-[46px] items-center justify-center rounded-full bg-active text-[13px] font-bold text-white disabled:opacity-60"
        >
          {statusChanging ? '…' : t('invoices.detail.sendButton')}
        </button>
      ) : selectedInvoice.status === 'paid' || selectedInvoice.status === 'cancelled' ? null : (
        <button
          type="button"
          onClick={() => handleStatusChange('paid')}
          disabled={statusChanging}
          className="flex min-h-[46px] items-center justify-center rounded-full bg-active text-[13px] font-bold text-white disabled:opacity-60"
        >
          {statusChanging ? '…' : t('invoices.detail.markPaidButton')}
        </button>
      )}
    </div>
  ) : null

  const deleteDialog = selectedInvoice ? (
    <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('invoices.detail.deleteConfirmTitleNumbered', { number: selectedInvoice.invoice_number })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('invoices.detail.deleteConfirmDescription2')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={handleDeleteInvoice} disabled={deleting}>
            {deleting ? t('products.detail.deleting') : t('common.delete')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  ) : null

  return (
    <div className="flex flex-col gap-5">
      {/* --- Mobile (< 1024px) --- */}
      <div className="flex flex-col gap-4 pb-28 lg:hidden">
        <div className="flex items-center justify-between">
          <h1 className="text-[28px] font-bold tracking-tight text-ink">{t('invoices.title')}</h1>
          {isRouteAllowed('/clients', can) ? (
            <Button variant="secondary" asChild>
              <Link href="/clients">
                <Users className="size-[18px]" strokeWidth={1.9} />
                {t('invoices.list.clientsButton')}
              </Link>
            </Button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1.5 rounded-tile bg-hero p-3.5 text-white">
            <span className="text-[13px] text-navy-text">{t('invoices.list.toCollect')}</span>
            <span className="text-xl font-bold">{formatAmount(unpaidAmount, language)}</span>
            <span className="text-xs font-semibold text-brand-200">
              {t('invoices.list.invoicesSentCount', { count: unpaidCount })}
            </span>
          </div>
          <div className="flex flex-col gap-1.5 rounded-tile border border-line bg-surface p-3.5">
            <span className="text-[13px] text-subtle">{t('invoices.list.paidThisMonth')}</span>
            <span className="text-xl font-bold text-success">{formatAmount(thisMonthTotal, language)}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <FilterChips
            options={FILTERS.map((f) => (f.value === 'all' ? { ...f, label: t('invoices.list.allFilterWithCount', { count: allCount }) } : f))}
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as FilterValue)}
            className="flex-nowrap"
          />
        </div>

        {mobileQuery.error && mobileInvoices.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <AlertCircle className="size-10 text-subtle" />
            <p className="text-sm text-subtle">{t('invoices.list.loadInvoicesError')}</p>
            <Button variant="secondary" onClick={() => void mobileQuery.refetch()}>
              {t('wallet.list.retry')}
            </Button>
          </div>
        ) : mobileLoading ? (
          <div className="flex flex-col gap-2.5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[76px] animate-pulse rounded-tile bg-surface-soft" />
            ))}
          </div>
        ) : mobileInvoices.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm text-subtle">{t('invoices.list.noInvoicesYet')}</p>
            {canManageInvoices ? (
              <Button variant="primary" asChild>
                <Link href="/invoices/new">{t('invoices.newInvoice')}</Link>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {mobileInvoices.map((inv) => {
              const statusDisplay = getInvoiceStatusDisplay(inv, t)
              return (
                <Link
                  key={inv.id}
                  href={`/invoices/${inv.id}`}
                  className="flex flex-col gap-2.5 rounded-tile border border-line bg-surface p-3.5"
                >
                  <span className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-subtle">{inv.invoice_number}</span>
                    <StatusBadge
                      tone={statusDisplay.tone}
                      label={statusDisplay.label}
                      className={statusDisplay.strikethrough ? 'line-through' : ''}
                    />
                  </span>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-[15px] font-bold text-ink">{inv.client?.name}</span>
                      <span className="text-xs text-subtle">{formatDate(inv.issued_at, language, 'D MMM YYYY')}</span>
                    </span>
                    <span className="shrink-0 text-[17px] font-bold text-ink">
                      {formatAmount(Number(inv.total), language)} F
                    </span>
                  </span>
                </Link>
              )
            })}
            {mobileInvoices.length < mobileTotal ? (
              <button
                type="button"
                onClick={() => void mobileQuery.fetchNextPage()}
                disabled={mobileLoadingMore}
                className="flex min-h-11 items-center justify-center rounded-full border border-line-strong bg-surface text-sm font-semibold text-ink"
              >
                {mobileLoadingMore ? t('invoices.list.loadingMore') : t('invoices.list.loadMore', { count: mobileTotal - mobileInvoices.length })}
              </button>
            ) : null}
          </div>
        )}

        {canManageInvoices ? (
          <Link
            href="/invoices/new"
            aria-label={t('invoices.list.newInvoiceAria')}
            className="fixed bottom-[100px] right-5 z-30 flex h-14 items-center gap-2 rounded-full bg-brand-500 px-5 text-[15px] font-bold text-white shadow-button"
          >
            <Plus className="size-5" strokeWidth={2.2} />
            {t('invoices.newInvoice')}
          </Link>
        ) : null}
      </div>

      {/* --- Ordinateur (≥ 1024px) --- */}
      <div className="hidden flex-col gap-5 lg:flex">
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex flex-col gap-0.5">
            <h1 className="text-[28px] font-bold tracking-tight text-ink">{t('invoices.title')}</h1>
            <span className="text-sm text-subtle">{t('invoices.list.subtitleDesktop')}</span>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {canExport ? (
              <Button variant="glass" onClick={handleExport}>
                <Download className="size-[18px]" />
                {t('products.list.exportExcel')}
              </Button>
            ) : null}
            {canManageInvoices ? (
              <Button variant="primary" asChild>
                <Link href="/invoices/new">
                  <Plus className="size-[18px]" strokeWidth={2.2} />
                  {t('invoices.newInvoice')}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>

        {loadingStats ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[110px] animate-pulse rounded-[24px] bg-surface-soft" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{summaryCards}</div>
        )}

        <div className="flex flex-wrap items-start gap-5">
          <Card className="flex flex-[3_1_560px] flex-col gap-3.5 rounded-panel p-[22px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <FilterChips
                options={FILTERS.map((f) => (f.value === 'all' ? { ...f, label: t('invoices.list.allFilterWithCount', { count: allCount }) } : f))}
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as FilterValue)}
              />
              <div className="relative flex">
                <Search className="pointer-events-none absolute left-3.5 top-2.5 size-[18px] text-subtle" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('invoices.list.searchPlaceholderShort')}
                  className="h-11 w-[220px] rounded-full border border-line bg-canvas pl-10 pr-4 text-sm text-ink outline-none"
                />
              </div>
            </div>

            {invoicesError ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <AlertCircle className="size-10 text-subtle" />
                <p className="text-sm text-subtle">{invoicesError}</p>
                <Button variant="secondary" onClick={() => void invoicesQuery.refetch()}>
                  {t('wallet.list.retry')}
                </Button>
              </div>
            ) : loadingInvoices ? (
              <div className="flex flex-col gap-2">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-tile bg-surface-soft" />
                ))}
              </div>
            ) : invoices.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-sm text-subtle">{t('invoices.list.noInvoicesYet')}</p>
                {canManageInvoices ? (
                  <Button variant="primary" asChild>
                    <Link href="/invoices/new">{t('invoices.newInvoice')}</Link>
                  </Button>
                ) : null}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] border-collapse text-sm">
                    <thead>
                      <tr className="text-left text-xs font-semibold uppercase tracking-wide text-subtle">
                        <th className="px-2 py-2.5">{t('invoices.list.colNumber')}</th>
                        <th className="px-2 py-2.5">{t('invoices.client')}</th>
                        <th className="px-2 py-2.5">{t('invoices.date')}</th>
                        <th className="px-2 py-2.5">{t('invoices.list.colStatus')}</th>
                        <th className="px-2 py-2.5 text-right">{t('transactions.amount')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv, i) => {
                        const statusDisplay = getInvoiceStatusDisplay(inv, t)
                        const active = inv.id === selectedId
                        const tint = AVATAR_TINTS[i % AVATAR_TINTS.length]
                        return (
                          <tr
                            key={inv.id}
                            onClick={() => selectInvoice(inv.id)}
                            className={`cursor-pointer border-t border-divider ${active ? 'bg-brand-50' : ''}`}
                          >
                            <td className="px-2 py-0">
                              <button
                                type="button"
                                aria-pressed={active}
                                className="flex min-h-[52px] items-center bg-transparent text-sm font-bold text-brand-700"
                              >
                                {inv.invoice_number}
                              </button>
                            </td>
                            <td className="px-2 py-0">
                              <span className="flex items-center gap-2.5">
                                <span
                                  className={`flex size-[34px] shrink-0 items-center justify-center rounded-full text-xs font-bold ${tint.bg} ${tint.text}`}
                                >
                                  {initials(inv.client?.name ?? '')}
                                </span>
                                <span className="font-semibold text-ink">{inv.client?.name}</span>
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-2 py-0 text-ink-3">
                              {formatDate(inv.issued_at, language, 'D MMM YYYY')}
                            </td>
                            <td className="px-2 py-0">
                              <StatusBadge
                                tone={statusDisplay.tone}
                                label={statusDisplay.label}
                                className={statusDisplay.strikethrough ? 'line-through' : ''}
                              />
                            </td>
                            <td className="whitespace-nowrap px-2 py-0 text-right font-bold text-ink">
                              {formatAmount(Number(inv.total), language)} F
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={page}
                  pageCount={pageCount}
                  onPageChange={setPage}
                  summary={t('invoices.list.shownOfTotal', { shown: invoices.length, total: totalCount })}
                />
              </>
            )}
          </Card>

          <aside
            aria-label={t('invoices.list.previewAria')}
            className="glass-panel flex flex-[2_1_340px] flex-col gap-3.5 rounded-panel p-[18px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">{t('invoices.preview')}</h2>
              {selectedInvoice ? (
                (() => {
                  const statusDisplay = getInvoiceStatusDisplay(selectedInvoice, t)
                  return (
                    <StatusBadge
                      tone={statusDisplay.tone}
                      label={statusDisplay.label}
                      className={statusDisplay.strikethrough ? 'line-through' : ''}
                    />
                  )
                })()
              ) : null}
            </div>

            {loadingSelected || !selectedInvoice ? (
              <div className="h-[420px] animate-pulse rounded-[20px] bg-surface-soft" />
            ) : (
              <InvoicePreviewCard invoice={selectedInvoice} />
            )}

            {previewActions}

            {canManageInvoices && selectedInvoice && selectedInvoice.status !== 'paid' ? (
              <button
                type="button"
                onClick={() => setDeleteDialogOpen(true)}
                className="self-start text-[13px] font-semibold text-danger-strong"
              >
                {t('invoices.detail.deleteInvoiceButton')}
              </button>
            ) : null}
          </aside>
        </div>
      </div>

      {deleteDialog}
    </div>
  )
}

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTheme } from '@/components/theme-provider'
import { toast } from 'sonner'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react'

import { useAuth } from '@/contexts/AuthContext'
import { FORGOT_PATH, withEmail } from '@/lib/password-reset/flow'
import { useSettings } from '@/contexts/SettingsContext'
import { useLanguage } from '@/lib/i18n/context/LanguageContext'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import type { AppLanguage } from '@/lib/i18n/current-language'
import { keys } from '@/lib/query-keys'
import { useNotifications } from '@/hooks/useNotifications'
import { usePermissions } from '@/hooks/usePermissions'
import { homeRouteForUser } from '@/lib/permissions/home-route'
import { updateUserProfile, updateUserPassword } from '@/lib/auth'
import { getCompany, updateCompany, type Company } from '@/lib/services/company'
import { ImageUploader } from '@/components/media/image-uploader'
import { MediaImage } from '@/components/media/media-image'
import {
  getReceiptSettings,
  updateReceiptSettings,
  DEFAULT_RECEIPT_SETTINGS,
  type ReceiptSettings,
  type ReceiptWidth,
} from '@/lib/services/receipt-settings'
import { buildReceipt, type ReceiptModel } from '@/lib/receipt/build-receipt'
import { generateReceiptQrDataUrl } from '@/lib/receipt/qr'
import { printReceiptModel } from '@/lib/receipt/print-receipt'
import { encodeCharsetTestPage, encodeReceiptEscPosBlocks } from '@/lib/receipt/escpos-encoder'
import { DEFAULT_PRINTER_CHARSET, PRINTER_CHARSETS, type PrinterCharset } from '@/lib/receipt/escpos/charsets'
import { printerDotsFor } from '@/lib/receipt/escpos/raster'
import { loadLogoImageData } from '@/lib/receipt/load-logo-canvas'
import { formatMoney } from '@/lib/i18n/format'
import { isWebBluetoothSupported } from '@/lib/receipt/bluetooth-transport'
import { getPlatformInfo, isShareOnlyPlatform } from '@/lib/receipt/platform'
import { IosReceiptShare } from '@/components/waelly/ios-receipt-share'
import { useBluetoothPrinterStore } from '@/lib/stores/bluetooth-printer'
import { receiptLabels, sampleReceiptOperation } from '@/lib/receipt/receipt-context'
import {
  readDefaultPrintMode,
  writeDefaultPrintMode,
  readAutoPrintPreference,
  writeAutoPrintPreference,
  resolveAutoPrint,
  readPrinterCharset,
  writePrinterCharset,
  readPrintLogo,
  writePrintLogo,
  readPrintQr,
  writePrintQr,
  readCutPaper,
  writeCutPaper,
  readLabelBarcodeMode,
  writeLabelBarcodeMode,
  type DefaultPrintMode,
} from '@/lib/receipt/printer-preferences'
import { ReceiptView } from '@/components/waelly/receipt-view'
import { getCollaborators } from '@/lib/services/collaborators'
import { Button } from '@/components/waelly'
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ConnectedDevices } from '@/components/settings/connected-devices'

/**
 * Paramètres — design/maquettes/ordinateur/Web-Parametres.dc.html (≥ 1024px)
 * et design/maquettes/mobile/Parametres.dc.html (< 768px). Un seul
 * composant, deux rendus (hidden md:block / md:hidden) partageant le même
 * état et les mêmes mutations — voir § « COMMUN » de la consigne.
 *
 * Écarts assumés (aucun endpoint réel ne permet de les réaliser) :
 * - « Changer la photo » (profil) : aucun endpoint d'upload pour l'avatar
 *   utilisateur (PUT /api/user/profile attend `profile_image` comme simple
 *   chaîne ≤ 255 caractères, pas un fichier). L'aperçu local fonctionne,
 *   mais n'est pas persisté côté serveur.
 * - « Dissocier » / « Connecter » (comptes Google/Facebook) : le backend n'a
 *   ni endpoint de dissociation, ni réelle association d'un second
 *   fournisseur à un compte existant (colonne `provider` unique sur
 *   l'utilisateur, pas une table de liaisons). Les boutons affichent le
 *   statut réel mais n'exécutent qu'un message d'information.
 * - « Supprimer mon compte » : aucun endpoint de suppression de compte
 *   n'existe côté backend. La boîte de confirmation (avec saisie du nom de
 *   l'entreprise) est fonctionnelle, mais la confirmation finale affiche un
 *   message d'indisponibilité plutôt que d'appeler une route inexistante.
 */

type TabId = 'profil' | 'entreprise' | 'preferences' | 'ticket' | 'securite'

const TABS: { id: TabId; labelKey: string }[] = [
  { id: 'profil', labelKey: 'settings.tabs.profile' },
  { id: 'entreprise', labelKey: 'settings.tabs.company' },
  { id: 'preferences', labelKey: 'settings.tabs.preferences' },
  { id: 'ticket', labelKey: 'settings.tabs.receipt' },
  { id: 'securite', labelKey: 'settings.tabs.security' },
]

const RECEIPT_WIDTH_OPTIONS: { value: ReceiptWidth; labelKey: string }[] = [
  { value: '58mm', labelKey: 'settings.receipt.width58' },
  { value: '80mm', labelKey: 'settings.receipt.width80' },
]

// FCFA (XOF)/Euro/Dollar : le CODE devise (abréviation) reste identique quelle
// que soit la langue par convention internationale — seul le nom complet
// pourrait changer ("Euro" est déjà identique en fr/en). Aucune clé i18n
// nécessaire ici.
const CURRENCY_OPTIONS = [
  { value: 'FCFA', label: 'FCFA (XOF)' },
  { value: 'EUR', label: 'Euro (EUR)' },
  { value: 'USD', label: 'Dollar (USD)' },
]
// Le nom d'une langue s'affiche toujours DANS cette langue, jamais traduit
// ("Français" et "English" restent tels quels, quelle que soit la langue de
// l'interface) — convention standard des sélecteurs de langue.
const LANGUAGE_OPTIONS = [
  { value: 'fr', label: 'Français' }, // i18n:allow — nom de langue affiché dans sa propre langue, jamais traduit
  { value: 'en', label: 'English' },
]
// Listes alignées sur l'onboarding (app/(onboarding)/onboarding/entreprise)
// pour qu'un même champ ait la même liste de choix partout dans l'app.
// Valeurs stockées en base telles quelles (pas encore de clé i18n séparée
// valeur/affichage pour ces données métier — restent en français pour
// l'instant, y compris en anglais ; voir rapport final du lot).
const SECTOR_OPTIONS = ['Mode & textile', 'Alimentation', 'Cosmétique', 'Électronique', 'Restauration', 'Services', 'Autre'] // i18n:allow — valeurs métier stockées en base, pas encore de clé valeur/affichage séparée
const LEGAL_STATUS_OPTIONS = ['Entreprise individuelle', 'SARL', 'SA', 'Auto-entrepreneur']
const THEME_OPTIONS: { id: 'light' | 'dark' | 'system'; labelKey: string }[] = [
  { id: 'light', labelKey: 'settings.preferences.themeLight' },
  { id: 'dark', labelKey: 'settings.preferences.themeDark' },
  { id: 'system', labelKey: 'settings.preferences.themeAuto' },
]

// Cycle de 5 couleurs d'avatar — design/DESIGN.md § 2.
const AVATAR_CYCLE = [
  { bg: 'bg-brand-100', text: 'text-brand-600' },
  { bg: 'bg-info-bg', text: 'text-info' },
  { bg: 'bg-warning-bg', text: 'text-warning' },
  { bg: 'bg-success-bg', text: 'text-success-strong' },
  { bg: 'bg-danger-bg', text: 'text-danger-strong' },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function splitFullName(fullName: string): { first_name: string; last_name: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  return { first_name: parts[0] ?? '', last_name: parts.slice(1).join(' ') }
}

interface CompanyDraft {
  name: string
  sector: string
  headquarters: string
  phone: string
  legal_status: string
  bank_account_number: string
  tax_id: string
}

function companyToDraft(company: Company | null | undefined): CompanyDraft {
  return {
    name: company?.name ?? '',
    sector: company?.sector ?? '',
    headquarters: company?.headquarters ?? '',
    phone: company?.phone ?? '',
    legal_status: company?.legal_status ?? '',
    bank_account_number: company?.bank_account_number ?? '',
    tax_id: company?.tax_id ?? '',
  }
}

/** Champs partagés « Mon profil » — identiques carte ordinateur / bottom sheet mobile. */
function ProfileFields({
  fullName,
  onFullNameChange,
  email,
  onEmailChange,
  avatarLabel,
  photoUrl,
  onPhotoChange,
  idPrefix,
  t,
}: {
  fullName: string
  onFullNameChange: (v: string) => void
  email: string
  onEmailChange: (v: string) => void
  avatarLabel: string
  photoUrl: string | null
  onPhotoChange: () => void
  idPrefix: string
  t: ReturnType<typeof useTranslation>['t']
}) {
  return (
    <div className="flex flex-col gap-4.5">
      {/* Envoyée tout de suite (pas besoin d'« Enregistrer ») — voir ImageUploader. */}
      <ImageUploader
        kind="avatar"
        ownerId="me"
        value={photoUrl}
        onChange={onPhotoChange}
        alt={fullName}
        shape="circle"
        previewClassName="size-[72px]"
        fallback={
          <span
            className="flex size-full items-center justify-center text-[22px] font-extrabold text-white"
            style={{ background: 'linear-gradient(135deg, #6A4CF0, #2B2BD9)' }}
          >
            {avatarLabel}
          </span>
        }
      />
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))' }}>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-name`} className="text-[13px] font-semibold text-ink">
            {t('settings.profile.fullName')}
          </label>
          <input
            id={`${idPrefix}-name`}
            value={fullName}
            onChange={(e) => onFullNameChange(e.target.value)}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-email`} className="text-[13px] font-semibold text-ink">
            {t('settings.profile.email')}
          </label>
          <input
            id={`${idPrefix}-email`}
            type="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
      </div>
    </div>
  )
}

/** Champs partagés « Profil de l'entreprise » — identiques onglet ordinateur / bottom sheet mobile. */
function CompanyFields({
  draft,
  onChange,
  logoUrl,
  onLogoChange,
  canEditLogo,
  idPrefix,
  t,
}: {
  draft: CompanyDraft
  onChange: (next: CompanyDraft) => void
  logoUrl: string | null
  onLogoChange: () => void
  canEditLogo: boolean
  idPrefix: string
  t: ReturnType<typeof useTranslation>['t']
}) {
  const sectorOptions = draft.sector && !SECTOR_OPTIONS.includes(draft.sector) ? [draft.sector, ...SECTOR_OPTIONS] : SECTOR_OPTIONS
  const legalOptions =
    draft.legal_status && !LEGAL_STATUS_OPTIONS.includes(draft.legal_status)
      ? [draft.legal_status, ...LEGAL_STATUS_OPTIONS]
      : LEGAL_STATUS_OPTIONS

  return (
    <div className="flex flex-col gap-4.5">
      {/* Logo envoyé tout de suite (menu, tickets, factures) — voir ImageUploader. */}
      <ImageUploader
        kind="logo"
        ownerId="company"
        value={logoUrl}
        onChange={onLogoChange}
        alt={draft.name || t('settings.company.title')}
        previewClassName="size-[72px] rounded-[20px]"
        disabled={!canEditLogo}
        fallback={
          <span
            className="flex size-full items-center justify-center text-[22px] font-extrabold text-white"
            style={{ background: 'radial-gradient(100% 100% at 30% 20%, #8C74FF, #3420B8)' }}
          >
            {getInitials(draft.name || 'AC')}
          </span>
        }
      />
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))' }}>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-name`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.name')}
          </label>
          <input
            id={`${idPrefix}-name`}
            value={draft.name}
            onChange={(e) => onChange({ ...draft, name: e.target.value })}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-sector`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.sector')}
          </label>
          <select
            id={`${idPrefix}-sector`}
            value={draft.sector}
            onChange={(e) => onChange({ ...draft, sector: e.target.value })}
            className="h-12 rounded-field border border-line-strong bg-surface px-3 text-[15px] text-ink"
          >
            {sectorOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-hq`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.headquarters')}
          </label>
          <input
            id={`${idPrefix}-hq`}
            value={draft.headquarters}
            onChange={(e) => onChange({ ...draft, headquarters: e.target.value })}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-phone`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.phone')}
          </label>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            value={draft.phone}
            onChange={(e) => onChange({ ...draft, phone: e.target.value })}
            placeholder={t('settings.company.phonePlaceholder')}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-legal`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.legalStatus')}
          </label>
          <select
            id={`${idPrefix}-legal`}
            value={draft.legal_status}
            onChange={(e) => onChange({ ...draft, legal_status: e.target.value })}
            className="h-12 rounded-field border border-line-strong bg-surface px-3 text-[15px] text-ink"
          >
            {legalOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-iban`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.bankAccount')}
          </label>
          <input
            id={`${idPrefix}-iban`}
            value={draft.bank_account_number}
            onChange={(e) => onChange({ ...draft, bank_account_number: e.target.value })}
            placeholder={t('settings.company.bankAccountPlaceholder')}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-tax-id`} className="text-[13px] font-semibold text-ink">
            {t('settings.company.taxId')}
          </label>
          <input
            id={`${idPrefix}-tax-id`}
            value={draft.tax_id}
            onChange={(e) => onChange({ ...draft, tax_id: e.target.value })}
            placeholder={t('settings.company.taxIdPlaceholder')}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
        </div>
      </div>
    </div>
  )
}

const RECEIPT_TOGGLES: { key: keyof ReceiptSettings; labelKey: string }[] = [
  { key: 'show_logo', labelKey: 'settings.receipt.showLogo' },
  { key: 'show_address', labelKey: 'settings.receipt.showAddress' },
  { key: 'show_phone', labelKey: 'settings.receipt.showPhone' },
  { key: 'show_tax_id', labelKey: 'settings.receipt.showTaxId' },
  { key: 'show_qr', labelKey: 'settings.receipt.showQr' },
  { key: 'show_waelly_mention', labelKey: 'settings.receipt.showWaellyMention' },
]

/** Réglages "Ticket de caisse" + aperçu en direct — réutilisé onglet ordinateur / bottom sheet mobile (même principe que CompanyFields). */
function ReceiptSettingsFields({
  draft,
  onChange,
  company,
  idPrefix,
  t,
  language,
  currency,
  readOnly = false,
}: {
  draft: ReceiptSettings
  onChange: (next: ReceiptSettings) => void
  company: Company | null | undefined
  idPrefix: string
  t: ReturnType<typeof useTranslation>['t']
  language: AppLanguage
  currency: string | undefined
  /** Caissier : aperçu, impression de test et imprimante Bluetooth — sans modifier les réglages de l'entreprise. */
  readOnly?: boolean
}) {
  const [testPrinting, setTestPrinting] = React.useState(false)
  const previewRef = React.useRef<HTMLDivElement>(null)
  const [isIOSDevice, setIsIOSDevice] = React.useState(false)
  React.useEffect(() => setIsIOSDevice(isShareOnlyPlatform(getPlatformInfo())), [])

  const model = React.useMemo(
    () =>
      buildReceipt(
        sampleReceiptOperation(t),
        {
          name: company?.name || 'Waelly', // i18n:allow — nom de secours uniquement si l'entreprise n'a pas encore été configurée
          logoUrl: company?.logo_url ?? null,
          address: company?.headquarters ?? null,
          phone: company?.phone ?? null,
          taxId: company?.tax_id ?? null,
        },
        {
          width: draft.width,
          showLogo: draft.show_logo,
          showAddress: draft.show_address,
          showPhone: draft.show_phone,
          showTaxId: draft.show_tax_id,
          footerMessage: draft.footer_message,
          showQr: draft.show_qr,
          showWaellyMention: draft.show_waelly_mention,
        },
        {
          language,
          currency,
          labels: receiptLabels(t),
        }
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft, company, language, currency]
  )

  const handleTestPrint = async () => {
    setTestPrinting(true)
    try {
      const qrDataUrl = draft.show_qr ? await generateReceiptQrDataUrl('V-261028-0042') : null
      const started = printReceiptModel(model, qrDataUrl)
      if (!started) toast.error(t('wallet.receipt.printFailed'))
    } finally {
      setTestPrinting(false)
    }
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4.5">
        {readOnly ? (
          <>
            <p className="rounded-tile bg-surface-soft px-3.5 py-3 text-[13px] text-subtle">{t('settings.receipt.readOnlyHint')}</p>
            {isIOSDevice ? (
              <p className="text-xs text-subtle">{t('settings.receipt.autoPrintUnavailableIos')}</p>
            ) : (
              <DeviceAutoPrintToggle idPrefix={idPrefix} t={t} />
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-ink">{t('settings.receipt.widthLabel')}</span>
              <div className="flex gap-2">
                {RECEIPT_WIDTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...draft, width: opt.value })}
                    aria-pressed={draft.width === opt.value}
                    className={`flex h-11 flex-1 items-center justify-center rounded-field border text-sm font-semibold ${
                      draft.width === opt.value ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-strong text-ink-2'
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col">
              {RECEIPT_TOGGLES.map((toggle) => {
                const on = Boolean(draft[toggle.key])
                return (
                  <div key={toggle.key} className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0">
                    <span id={`${idPrefix}-${toggle.key}`} className="flex-1 text-sm font-semibold text-ink">
                      {t(toggle.labelKey)}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-labelledby={`${idPrefix}-${toggle.key}`}
                      onClick={() => onChange({ ...draft, [toggle.key]: !on })}
                      className="flex p-[3px]"
                      style={{
                        width: 50,
                        height: 30,
                        borderRadius: 15,
                        justifyContent: on ? 'flex-end' : 'flex-start',
                        background: on ? 'var(--color-brand-500)' : 'var(--toggle-off)',
                      }}
                    >
                      <span className="rounded-full bg-white" style={{ width: 24, height: 24, boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
                    </button>
                  </div>
                )
              })}
              {/* Impression automatique : réglage de CET APPAREIL, lié à son imprimante (plus un réglage d'entreprise). */}
              {isIOSDevice ? (
                <div className="flex flex-col gap-0.5 py-2.5">
                  <span className="text-sm font-semibold text-ink-3">{t('settings.receipt.autoPrint')}</span>
                  <span className="text-xs text-subtle">{t('settings.receipt.autoPrintUnavailableIos')}</span>
                </div>
              ) : (
                <DeviceAutoPrintToggle idPrefix={idPrefix} t={t} />
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor={`${idPrefix}-footer`} className="text-[13px] font-semibold text-ink">
                {t('settings.receipt.footerMessageLabel')}
              </label>
              <input
                id={`${idPrefix}-footer`}
                value={draft.footer_message ?? ''}
                onChange={(e) => onChange({ ...draft, footer_message: e.target.value.slice(0, 120) })}
                placeholder={t('settings.receipt.footerMessagePlaceholder')}
                maxLength={120}
                className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
              />
              <span className="self-end text-xs text-subtle">{(draft.footer_message ?? '').length}/120</span>
            </div>
          </>
        )}

        <Button type="button" variant="secondary" className="h-11 self-start px-5" onClick={handleTestPrint} disabled={testPrinting}>
          {t('settings.receipt.testPrintButton')}
        </Button>

        <BluetoothPrinterSection
          idPrefix={idPrefix}
          t={t}
          charsPerLine={draft.width === '80mm' ? 48 : 32}
          sampleModel={model}
          logoUrl={draft.show_logo ? (company?.logo_url ?? null) : null}
          companyName={company?.name || 'Waelly'} // i18n:allow — nom de secours uniquement si l'entreprise n'a pas encore été configurée
        />

        <div className="flex flex-col gap-2 border-t border-divider pt-4.5">
          <h3 className="text-[15px] font-bold text-ink">{t('settings.receipt.iosHelpTitle')}</h3>
          <p className="text-[13px] text-subtle">{t('settings.receipt.iosHelpText')}</p>
          {isIOSDevice ? (
            <IosReceiptShare
              nodeRef={previewRef}
              renderKey={JSON.stringify(model)}
              code="TEST"
              widthMm={draft.width === '80mm' ? 80 : 58}
              label={t('settings.receipt.iosTestShareButton')}
            />
          ) : null}
        </div>
      </div>

      <div className="flex w-full flex-col items-center gap-2 rounded-panel border border-line bg-canvas p-4 lg:w-auto">
        <span className="text-xs font-semibold uppercase tracking-wide text-subtle">{t('settings.receipt.previewLabel')}</span>
        <div className="rounded-tile bg-white p-3 shadow-sm">
          <div ref={previewRef}>
            <ReceiptView model={model} />
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * « Imprimer automatiquement après chaque vente » SUR CET APPAREIL (propriétaire
 * comme caissier) — liée à l'imprimante : désactivée et grisée sans imprimante
 * connectée, activée automatiquement dès qu'une imprimante se connecte,
 * désactivable ensuite.
 */
function DeviceAutoPrintToggle({ idPrefix, t }: { idPrefix: string; t: ReturnType<typeof useTranslation>['t'] }) {
  const connected = useBluetoothPrinterStore((s) => s.status === 'connected')
  const [devicePreference, setDevicePreference] = React.useState<boolean | null>(null)
  // Relu à chaque changement de connexion : une connexion vient de la réactiver.
  React.useEffect(() => setDevicePreference(readAutoPrintPreference()), [connected])
  const on = resolveAutoPrint(connected, devicePreference)
  const id = `${idPrefix}-device-auto-print`

  return (
    <div className="flex items-center gap-3 border-b border-line py-2.5">
      <span id={id} className="flex flex-1 flex-col gap-0.5">
        <span className={`text-sm font-semibold ${connected ? 'text-ink' : 'text-ink-3'}`}>{t('settings.receipt.deviceAutoPrintLabel')}</span>
        <span className="text-xs text-subtle">
          {connected ? t('settings.receipt.deviceAutoPrintHint') : t('settings.receipt.deviceAutoPrintNoPrinter')}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        disabled={!connected}
        data-auto-print={on ? 'on' : 'off'}
        onClick={() => {
          writeAutoPrintPreference(!on)
          setDevicePreference(!on)
        }}
        className="flex shrink-0 p-[3px] disabled:cursor-not-allowed disabled:opacity-50"
        style={{ width: 50, height: 30, borderRadius: 15, justifyContent: on ? 'flex-end' : 'flex-start', background: on ? 'var(--color-brand-500)' : 'var(--toggle-off)' }}
      >
        <span className="rounded-full bg-white" style={{ width: 24, height: 24, boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
      </button>
    </div>
  )
}

/**
 * "Imprimante Bluetooth" (étape 2 du chantier ticket de caisse) — impression
 * ESC/POS directe, sans fenêtre d'impression. Web Bluetooth n'existe QUE sur
 * Chrome/Chromium (Android et ordinateur) — absent sur Safari/iOS : cette
 * section entière se masque (return null) si indisponible, jamais un bouton
 * mort. Mode par défaut, table de caractères, logo, QR code et coupe papier
 * sont des préférences PROPRES À CET APPAREIL (un appairage Bluetooth ne se
 * synchronise pas entre appareils) — localStorage, pas receipt_settings.
 */
function BluetoothPrinterSection({
  idPrefix,
  t,
  charsPerLine,
  sampleModel,
  logoUrl,
  companyName,
}: {
  idPrefix: string
  t: ReturnType<typeof useTranslation>['t']
  charsPerLine: 32 | 48
  /** Ticket d'exemple (aperçu) — imprimé tel quel par « Imprimer un test », logo et QR compris s'ils sont activés. */
  sampleModel: ReceiptModel
  logoUrl: string | null
  companyName: string
}) {
  const [supported, setSupported] = React.useState(false)
  const [showAllDevices, setShowAllDevices] = React.useState(false)
  const [defaultMode, setDefaultModeState] = React.useState<DefaultPrintMode>('classic')
  const [charset, setCharsetState] = React.useState<PrinterCharset>(DEFAULT_PRINTER_CHARSET)
  const [printLogo, setPrintLogoState] = React.useState(false)
  const [printQr, setPrintQrState] = React.useState(false)
  const [charsetTesting, setCharsetTesting] = React.useState(false)
  const [cutPaper, setCutPaperState] = React.useState(false)
  const [labelBarcodeMode, setLabelBarcodeModeState] = React.useState<'native' | 'image'>('native')
  const [testPrinting, setTestPrinting] = React.useState(false)

  const status = useBluetoothPrinterStore((s) => s.status)
  const deviceName = useBluetoothPrinterStore((s) => s.deviceName)
  const batteryLevel = useBluetoothPrinterStore((s) => s.batteryLevel)
  const connect = useBluetoothPrinterStore((s) => s.connect)
  const reconnect = useBluetoothPrinterStore((s) => s.reconnect)
  const disconnect = useBluetoothPrinterStore((s) => s.disconnect)
  const printBlocks = useBluetoothPrinterStore((s) => s.print)
  const init = useBluetoothPrinterStore((s) => s.init)

  React.useEffect(() => {
    setSupported(isWebBluetoothSupported())
    setDefaultModeState(readDefaultPrintMode())
    setCharsetState(readPrinterCharset())
    setPrintLogoState(readPrintLogo())
    setPrintQrState(readPrintQr())
    setCutPaperState(readCutPaper())
    setLabelBarcodeModeState(readLabelBarcodeMode())
    init()
  }, [init])

  // Imprimante connectée (ici, depuis la Nouvelle vente ou reconnexion
  // automatique) : le store a mis « Bluetooth direct » par défaut — on l'affiche.
  React.useEffect(() => {
    if (status === 'connected') setDefaultModeState(readDefaultPrintMode())
  }, [status])

  if (!supported) {
    return (
      <div className="flex flex-col gap-2 border-t border-divider pt-4.5">
        <h3 className="text-[15px] font-bold text-ink">{t('settings.receipt.bluetoothTitle')}</h3>
        <p className="text-[13px] text-subtle">{t('settings.receipt.bluetoothUnsupported')}</p>
      </div>
    )
  }

  // Une imprimante qu'on vient de connecter devient l'imprimante par défaut
  // de cet appareil (sinon l'impression automatique passait encore par la
  // fenêtre d'impression du navigateur).
  const makeBluetoothDefault = () => {
    setDefaultModeState('bluetooth')
    writeDefaultPrintMode('bluetooth')
  }

  const handleConnect = async () => {
    try {
      await connect(showAllDevices)
      makeBluetoothDefault()
    } catch {
      toast.error(t('settings.receipt.bluetoothConnectFailed'))
    }
  }

  const handleReconnect = async () => {
    try {
      await reconnect()
      makeBluetoothDefault()
    } catch {
      toast.error(t('settings.receipt.bluetoothConnectFailed'))
    }
  }

  const handleTestPrint = async () => {
    setTestPrinting(true)
    try {
      // Le ticket d'exemple de l'aperçu, avec les réglages de CET appareil
      // (table, logo, QR) — pour vérifier le logo et le QR avant une vraie vente.
      const logoImage =
        printLogo && logoUrl ? await loadLogoImageData(logoUrl, Math.round(printerDotsFor(sampleModel.width) * 0.6), 160) : null
      const blocks = encodeReceiptEscPosBlocks(sampleModel, {
        charset,
        cutPaper,
        printLogo,
        logoImage,
        printQr,
        companyNameFallback: companyName,
      })
      const result = await printBlocks(blocks)
      if (!result.ok) toast.error(t('settings.receipt.bluetoothNotConnected'))
    } finally {
      setTestPrinting(false)
    }
  }

  const handleCharsetTest = async () => {
    setCharsetTesting(true)
    try {
      const blocks = encodeCharsetTestPage(charsPerLine === 48 ? '80mm' : '58mm', charset, {
        title: t('settings.receipt.charsetTestTitle'),
        charsetName: t(`settings.receipt.charset.${charset}`),
        // Caractères ÉPROUVÉS, pas du texte d'interface : mêmes lettres et
        // même format fr-FR (séparateur U+202F) que sur un vrai ticket, quelle
        // que soit la langue de l'app.
        accents: 'é è à ç ù ô', // i18n:allow — échantillon de caractères à tester, jamais traduit
        amount: `${formatMoney(130000, 'FCFA', 'fr')} - 1 250 000`,
        multiply: `1 × ${formatMoney(130000, 'FCFA', 'fr')}`,
      })
      const result = await printBlocks(blocks)
      if (!result.ok) toast.error(t('settings.receipt.bluetoothNotConnected'))
    } finally {
      setCharsetTesting(false)
    }
  }

  const statusLabel =
    status === 'connected'
      ? t('settings.receipt.bluetoothConnected', { name: deviceName ?? '' })
      : status === 'connecting'
        ? t('settings.receipt.bluetoothConnecting')
        : t('settings.receipt.bluetoothDisconnected')

  const toggleRow = (id: string, label: string, value: boolean, onToggle: () => void, lastRow = false) => (
    <div className={`flex items-center gap-3 py-2.5 ${lastRow ? '' : 'border-b border-line'}`}>
      <span id={id} className="flex-1 text-sm font-semibold text-ink">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-labelledby={id}
        onClick={onToggle}
        className="flex p-[3px]"
        style={{
          width: 50,
          height: 30,
          borderRadius: 15,
          justifyContent: value ? 'flex-end' : 'flex-start',
          background: value ? 'var(--color-brand-500)' : 'var(--toggle-off)',
        }}
      >
        <span className="rounded-full bg-white" style={{ width: 24, height: 24, boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
      </button>
    </div>
  )

  return (
    <div className="flex flex-col gap-3 border-t border-divider pt-4.5">
      <h3 className="text-[15px] font-bold text-ink">{t('settings.receipt.bluetoothTitle')}</h3>

      <div className="flex items-center gap-2 rounded-tile bg-surface-soft px-4 py-3">
        <span className={`size-2.5 shrink-0 rounded-full ${status === 'connected' ? 'bg-success-strong' : 'bg-line-strong'}`} />
        <span className="flex-1 text-sm font-semibold text-ink">{statusLabel}</span>
        {status === 'connected' && batteryLevel != null && batteryLevel <= 20 ? (
          <span className="text-xs font-semibold text-warning">{t('settings.receipt.bluetoothLowBattery')}</span>
        ) : null}
      </div>

      <label className="flex items-center gap-2 text-[13px] text-ink-2">
        <input
          type="checkbox"
          checked={showAllDevices}
          onChange={(e) => setShowAllDevices(e.target.checked)}
          className="size-4"
        />
        {t('settings.receipt.bluetoothShowAllDevices')}
      </label>

      <div className="flex flex-wrap gap-2">
        {status === 'connected' ? (
          <Button type="button" variant="secondary" className="h-11 px-5" onClick={disconnect}>
            {t('settings.receipt.bluetoothDisconnectButton')}
          </Button>
        ) : (
          <>
            <Button type="button" variant="secondary" className="h-11 px-5" onClick={handleConnect} disabled={status === 'connecting'}>
              {t('settings.receipt.bluetoothConnectButton')}
            </Button>
            <Button type="button" variant="secondary" className="h-11 px-5" onClick={handleReconnect} disabled={status === 'connecting'}>
              {t('settings.receipt.bluetoothReconnectButton')}
            </Button>
          </>
        )}
        <Button
          type="button"
          variant="secondary"
          className="h-11 px-5"
          onClick={handleTestPrint}
          disabled={testPrinting || status !== 'connected'}
        >
          {t('settings.receipt.bluetoothTestPrintButton')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="h-11 px-5"
          onClick={handleCharsetTest}
          disabled={charsetTesting || status !== 'connected'}
        >
          {t('settings.receipt.charsetTestButton')}
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-ink">{t('settings.receipt.charsetLabel')}</span>
        <div className="grid grid-cols-2 gap-2">
          {PRINTER_CHARSETS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setCharsetState(value)
                writePrinterCharset(value)
              }}
              aria-pressed={charset === value}
              className={`flex min-h-11 items-center justify-center rounded-field border px-2 text-center text-[13px] font-semibold ${
                charset === value ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-strong text-ink-2'
              }`}
            >
              {t(`settings.receipt.charset.${value}`)}
            </button>
          ))}
        </div>
        <span className="text-xs text-subtle">{t('settings.receipt.charsetHint')}</span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[13px] font-semibold text-ink">{t('settings.receipt.defaultModeLabel')}</span>
        <div className="flex gap-2">
          {(['bluetooth', 'classic'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setDefaultModeState(mode)
                writeDefaultPrintMode(mode)
              }}
              aria-pressed={defaultMode === mode}
              className={`flex h-11 flex-1 items-center justify-center rounded-field border text-sm font-semibold ${
                defaultMode === mode ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-strong text-ink-2'
              }`}
            >
              {mode === 'bluetooth' ? t('settings.receipt.defaultModeBluetooth') : t('settings.receipt.defaultModeClassic')}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col">
        {toggleRow(`${idPrefix}-print-logo`, t('settings.receipt.printLogoLabel'), printLogo, () => {
          const next = !printLogo
          setPrintLogoState(next)
          writePrintLogo(next)
        })}
        {toggleRow(`${idPrefix}-print-qr`, t('settings.receipt.printQrLabel'), printQr, () => {
          const next = !printQr
          setPrintQrState(next)
          writePrintQr(next)
        })}
        {toggleRow(
          `${idPrefix}-cut`,
          t('settings.receipt.cutPaperLabel'),
          cutPaper,
          () => {
            const next = !cutPaper
            setCutPaperState(next)
            writeCutPaper(next)
          },
          true
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span id={`${idPrefix}-label-barcode-mode`} className="text-[13px] font-semibold text-ink">
          {t('barcode.settings.barcodeMode')}
        </span>
        <div role="group" aria-labelledby={`${idPrefix}-label-barcode-mode`} className="flex flex-wrap gap-2">
          {(['native', 'image'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setLabelBarcodeModeState(mode)
                writeLabelBarcodeMode(mode)
              }}
              aria-pressed={labelBarcodeMode === mode}
              className={`flex min-h-11 flex-1 items-center justify-center rounded-field border px-3 text-center text-sm font-semibold ${
                labelBarcodeMode === mode ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line-strong text-ink-2'
              }`}
            >
              {mode === 'native' ? t('barcode.settings.barcodeModeNative') : t('barcode.settings.barcodeModeImage')}
            </button>
          ))}
        </div>
        <span className="text-xs text-subtle">{t('barcode.settings.barcodeModeHelp')}</span>
      </div>
    </div>
  )
}

/** Formulaire de changement de mot de passe — entièrement autonome (son propre bouton « Mettre à jour »), réutilisé carte ordinateur / bottom sheet mobile. */
function PasswordForm({ idPrefix, onSuccess, t }: { idPrefix: string; onSuccess?: () => void; t: ReturnType<typeof useTranslation>['t'] }) {
  const { user } = useAuth()
  // Ancien mot de passe oublié : même parcours que depuis la connexion
  // (propriétaire uniquement, un membre n'a pas d'e-mail).
  const forgotHref = user?.is_owner !== false && user?.email ? withEmail(FORGOT_PATH, user.email) : null
  const [current, setCurrent] = React.useState('')
  const [next, setNext] = React.useState('')
  const [confirm, setConfirm] = React.useState('')
  const [showCurrent, setShowCurrent] = React.useState(false)
  const [showNext, setShowNext] = React.useState(false)
  const [errors, setErrors] = React.useState<{ next?: string; confirm?: string }>({})
  const [submitting, setSubmitting] = React.useState(false)

  const handleSubmit = async () => {
    const nextErrors: { next?: string; confirm?: string } = {}
    if (next.length < 8) nextErrors.next = t('settings.security.passwordMinLength')
    if (confirm !== next) nextErrors.confirm = t('settings.security.passwordMismatch')
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitting(true)
    try {
      await updateUserPassword({
        current_password: current,
        new_password: next,
        new_password_confirmation: confirm,
      })
      toast.success(t('settings.security.passwordUpdated'))
      setCurrent('')
      setNext('')
      setConfirm('')
      onSuccess?.()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('settings.security.passwordUpdateFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${idPrefix}-current`} className="text-[13px] font-semibold text-ink">
          {t('settings.security.currentPassword')}
        </label>
        <div className="relative">
          <input
            id={`${idPrefix}-current`}
            type={showCurrent ? 'text' : 'password'}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className="h-12 w-full rounded-field border border-line-strong px-3.5 pr-11 text-[15px] text-ink"
          />
          <button
            type="button"
            onClick={() => setShowCurrent((v) => !v)}
            aria-label={showCurrent ? t('settings.security.hidePassword') : t('settings.security.showPassword')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3"
          >
            {showCurrent ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
      </div>
      <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))' }}>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-next`} className="text-[13px] font-semibold text-ink">
            {t('settings.security.newPassword')}
          </label>
          <div className="relative">
            <input
              id={`${idPrefix}-next`}
              type={showNext ? 'text' : 'password'}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className={`h-12 w-full rounded-field border px-3.5 pr-11 text-[15px] text-ink ${errors.next ? 'border-danger-border' : 'border-line-strong'}`}
            />
            <button
              type="button"
              onClick={() => setShowNext((v) => !v)}
              aria-label={showNext ? t('settings.security.hidePassword') : t('settings.security.showPassword')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3"
            >
              {showNext ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          </div>
          {errors.next ? <p className="text-xs text-danger-strong">{errors.next}</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${idPrefix}-confirm`} className="text-[13px] font-semibold text-ink">
            {t('settings.security.confirmPassword')}
          </label>
          <input
            id={`${idPrefix}-confirm`}
            type={showNext ? 'text' : 'password'}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={`h-12 rounded-field border px-3.5 text-[15px] text-ink ${errors.confirm ? 'border-danger-border' : 'border-line-strong'}`}
          />
          {errors.confirm ? <p className="text-xs text-danger-strong">{errors.confirm}</p> : null}
        </div>
      </div>
      <Button
        type="button"
        variant="black"
        className="h-[46px] self-start px-5"
        onClick={handleSubmit}
        disabled={submitting || !current || !next || !confirm}
      >
        {submitting ? <Loader2 className="size-4 animate-spin" /> : null}
        {t('common.update')}
      </Button>
      {forgotHref ? (
        <Link href={forgotHref} className="flex min-h-11 items-center self-start text-sm font-semibold text-brand-700">
          {t('settings.security.forgotPassword')}
        </Link>
      ) : null}
    </div>
  )
}

export default function SettingsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { user, logout, checkAuth } = useAuth()
  const { settings, updateSettings } = useSettings()
  const { t } = useTranslation()
  const { language, setLanguage, pseudoMode, togglePseudoMode } = useLanguage()
  const { unreadCount } = useNotifications()
  const { theme, resolvedTheme, setTheme } = useTheme()
  const [mountedTheme, setMountedTheme] = React.useState(false)
  React.useEffect(() => setMountedTheme(true), [])

  // Membre d'équipe : l'entreprise, le ticket, la devise, le seuil de stock
  // et l'équipe sont ceux du COMPTE — réservés à settings.manage /
  // team.manage. Il garde son profil, la langue, le thème, son code et la
  // déconnexion.
  const { can } = usePermissions()
  const canManageSettings = can('settings.manage')
  const canManageTeam = can('team.manage')
  const isOwner = !!user?.is_owner
  // Ticket de caisse : le caissier (sales.create) le voit en lecture seule —
  // aperçu, impression de test et son imprimante Bluetooth (propre à son
  // appareil) ; seul settings.manage modifie les réglages de l'entreprise.
  const canSeeReceipt = canManageSettings || can('sales.create')
  const receiptReadOnly = !canManageSettings
  const visibleTabs = TABS.filter(
    (tab) => canManageSettings || (tab.id !== 'entreprise' && (tab.id !== 'ticket' || canSeeReceipt))
  )

  const urlTab = searchParams.get('tab') as TabId | null
  // ?section=devices (lien de la notification « Nouvel appareil connecté ») : onglet Sécurité
  // sur ordinateur, feuille « Appareils connectés » ouverte sur téléphone.
  const urlSection = searchParams.get('section')
  const activeTab: TabId =
    urlTab && visibleTabs.some((tab) => tab.id === urlTab) ? urlTab : urlSection === 'devices' ? 'securite' : 'profil'
  const setActiveTab = (id: TabId) => router.replace(`/settings?tab=${id}`, { scroll: false })

  const { data: company } = useQuery({
    queryKey: keys.settings.company(),
    queryFn: getCompany,
    staleTime: 30 * 60 * 1000, // Paramètres/entreprise : 30 min
  })
  const { data: collaborators } = useQuery({
    queryKey: keys.collaborators.all,
    queryFn: getCollaborators,
    enabled: can('partners.view'),
    staleTime: 5 * 60 * 1000, // Collaborateurs : 5 min — même clé que /collaborators
  })
  const { data: receiptSettingsData } = useQuery({
    queryKey: keys.settings.receipt(),
    queryFn: getReceiptSettings,
    enabled: canSeeReceipt,
    staleTime: 10 * 60 * 1000,
  })

  // ---- Brouillon Profil ----
  const [fullName, setFullName] = React.useState('')
  const [email, setEmail] = React.useState('')
  React.useEffect(() => {
    if (user) {
      setFullName(`${user.first_name} ${user.last_name}`.trim())
      setEmail(user.email ?? '')
    }
  }, [user])
  const sourceFullName = user ? `${user.first_name} ${user.last_name}`.trim() : ''
  const profileDirty = fullName !== sourceFullName || email !== (user?.email ?? '')

  // ---- Brouillon Entreprise ----
  const [companyDraft, setCompanyDraft] = React.useState<CompanyDraft>(companyToDraft(undefined))
  React.useEffect(() => {
    if (company) setCompanyDraft(companyToDraft(company))
  }, [company])
  const sourceCompanyDraft = companyToDraft(company)
  const companyDirty = JSON.stringify(companyDraft) !== JSON.stringify(sourceCompanyDraft)

  // ---- Brouillon Préférences ----
  // La langue n'est PAS un brouillon : elle s'applique immédiatement (voir
  // le sélecteur plus bas, qui appelle setLanguage() directement) — exigence
  // explicite du correctif i18n, contrairement à devise/seuil qui restent
  // en attente d'un clic sur "Enregistrer".
  const [currency, setCurrency] = React.useState('FCFA')
  const [threshold, setThreshold] = React.useState(5)
  React.useEffect(() => {
    if (settings) {
      setCurrency(settings.currency)
      setThreshold(settings.low_stock_threshold)
    }
  }, [settings])
  const prefsDirty =
    !!settings && (currency !== settings.currency || threshold !== settings.low_stock_threshold)

  // ---- Brouillon Ticket de caisse ----
  const [receiptDraft, setReceiptDraft] = React.useState<ReceiptSettings>(DEFAULT_RECEIPT_SETTINGS)
  React.useEffect(() => {
    if (receiptSettingsData) setReceiptDraft(receiptSettingsData)
  }, [receiptSettingsData])
  const receiptDirty = !!receiptSettingsData && JSON.stringify(receiptDraft) !== JSON.stringify(receiptSettingsData)

  const [saving, setSaving] = React.useState(false)
  const [mobileEditProfileOpen, setMobileEditProfileOpen] = React.useState(false)
  const [mobileCompanyOpen, setMobileCompanyOpen] = React.useState(false)
  const [mobileTicketOpen, setMobileTicketOpen] = React.useState(false)
  const [mobilePasswordOpen, setMobilePasswordOpen] = React.useState(false)
  const [mobileDevicesOpen, setMobileDevicesOpen] = React.useState(false)
  React.useEffect(() => {
    if (urlSection === 'devices' && window.matchMedia('(max-width: 767px)').matches) setMobileDevicesOpen(true)
  }, [urlSection])
  const [logoutDialogOpen, setLogoutDialogOpen] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = React.useState('')

  const isDirty =
    activeTab === 'profil'
      ? profileDirty
      : activeTab === 'entreprise'
        ? companyDirty
        : activeTab === 'preferences'
          ? prefsDirty
          : activeTab === 'ticket'
            ? receiptDirty
            : false

  // Photo et logo sont envoyés dès qu'ils sont choisis : on rafraîchit
  // l'utilisateur (menu, avatar) ou l'entreprise (menu, ticket).
  const handlePhotoChange = () => void checkAuth()
  const handleLogoChange = () => void queryClient.invalidateQueries({ queryKey: keys.settings.company() })

  const handleSave = async () => {
    setSaving(true)
    try {
      if (activeTab === 'profil') {
        const { first_name, last_name } = splitFullName(fullName)
        // E-mail facultatif (membre sans e-mail) : ne pas envoyer une chaîne vide.
        await updateUserProfile({ first_name, last_name, ...(email.trim() ? { email: email.trim() } : {}) })
        await checkAuth()
        toast.success(t('settings.saveSuccess'))
      } else if (activeTab === 'entreprise') {
        await updateCompany(companyDraft)
        await queryClient.invalidateQueries({ queryKey: keys.settings.company() })
        toast.success(t('settings.saveSuccess'))
      } else if (activeTab === 'preferences') {
        await updateSettings({ currency, low_stock_threshold: threshold })
      } else if (activeTab === 'ticket') {
        const updated = await updateReceiptSettings(receiptDraft)
        setReceiptDraft(updated)
        await queryClient.invalidateQueries({ queryKey: keys.settings.receipt() })
        toast.success(t('settings.saveSuccess'))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('settings.saveFailed'))
      if (activeTab === 'entreprise') setCompanyDraft(sourceCompanyDraft)
      if (activeTab === 'profil') {
        setFullName(sourceFullName)
        setEmail(user?.email ?? '')
      }
      if (activeTab === 'ticket') setReceiptDraft(receiptSettingsData ?? DEFAULT_RECEIPT_SETTINGS)
    } finally {
      setSaving(false)
    }
  }

  const avatarInitials = getInitials(sourceFullName || user?.username || '?')
  const providerConnected = (provider: 'google' | 'facebook') => user?.provider === provider
  const notConfigured = () => toast.info(t('settings.profile.notAvailable'))

  // Le propriétaire compte comme membre à part entière sur /collaborators
  // (sa part == user.company_share y est affichée au même titre que les
  // collaborateurs) : ce sous-titre doit refléter le même total.
  const allMembers = user
    ? [{ id: 'owner', name: `${user.first_name} ${user.last_name}`.trim(), image: user.profile_image ?? null }, ...(collaborators ?? [])]
    : (collaborators ?? [])
  const collaboratorAvatars = allMembers.slice(0, 3)
  const collaboratorCount = allMembers.length

  const handleConfirmLogout = async () => {
    setLogoutDialogOpen(false)
    await logout()
  }

  return (
    <>
      {/* ============================= ORDINATEUR (≥ 768px / md) ============================= */}
      <div className="hidden flex-col gap-5 md:flex">
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex flex-col gap-0.5">
            <h1 className="text-[28px] font-bold tracking-tight text-ink">{t('settings.pageTitle')}</h1>
            <span className="text-sm text-subtle">{t('settings.pageSubtitle')}</span>
          </div>
          {activeTab !== 'securite' && !(activeTab === 'ticket' && receiptReadOnly) ? (
            <button
              type="button"
              onClick={handleSave}
              disabled={!isDirty || saving}
              className="flex h-12 items-center rounded-full px-5.5 text-sm font-bold text-white disabled:opacity-50"
              style={{
                background: 'radial-gradient(100% 140% at 20% 0%, #8C74FF 0%, #5B3FE6 50%, #3420B8 100%)',
                boxShadow: '0 8px 20px rgba(75,47,214,0.35)',
              }}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('common.save')}
            </button>
          ) : null}
        </div>

        <div
          role="tablist"
          aria-label={t('settings.sectionsAria')}
          className="glass self-start flex flex-wrap gap-1 rounded-panel p-1"
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
            const idx = visibleTabs.findIndex((tab) => tab.id === activeTab)
            const next = e.key === 'ArrowRight' ? (idx + 1) % visibleTabs.length : (idx - 1 + visibleTabs.length) % visibleTabs.length
            setActiveTab(visibleTabs[next].id)
          }}
        >
          {visibleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === activeTab}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] rounded-full px-5 text-sm ${
                tab.id === activeTab ? 'bg-active font-bold text-white' : 'bg-transparent font-semibold text-ink-2'
              }`}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        {activeTab === 'profil' ? (
          <div className="flex flex-wrap items-start gap-5">
            <section className="flex flex-[3_1_460px] flex-col gap-4.5 rounded-panel bg-surface p-6 shadow-card">
              <h2 className="text-lg font-bold text-ink">{t('settings.profile.title')}</h2>
              <ProfileFields
                fullName={fullName}
                onFullNameChange={setFullName}
                email={email}
                onEmailChange={setEmail}
                avatarLabel={avatarInitials}
                photoUrl={user?.profile_image ?? null}
                onPhotoChange={handlePhotoChange}
                idPrefix="profil-desktop"
                t={t}
              />
            </section>
            <section className="flex flex-[2_1_300px] flex-col gap-3 rounded-panel bg-surface p-6 shadow-card">
              <h2 className="text-lg font-bold text-ink">{t('settings.profile.connectedAccounts')}</h2>
              <div className="flex items-center gap-3 border-b border-divider py-2.5">
                <span className="flex size-9 items-center justify-center rounded-full border border-dashed border-ink-3 font-bold text-ink">
                  G
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold text-ink">Google</span>
                  <span className={`text-xs ${providerConnected('google') ? 'text-success-strong' : 'text-subtle'}`}>
                    {providerConnected('google') ? t('settings.profile.connected') : t('settings.profile.notConnected')}
                  </span>
                </span>
                {providerConnected('google') ? (
                  <Button type="button" variant="secondary" className="h-[38px] px-3.5 text-[13px]" onClick={notConfigured}>
                    {t('settings.profile.disconnect')}
                  </Button>
                ) : (
                  <Button type="button" variant="black" className="h-[38px] px-3.5 text-[13px]" onClick={notConfigured}>
                    {t('settings.profile.connect')}
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-3 py-2.5">
                <span className="flex size-9 items-center justify-center rounded-full border border-dashed border-ink-3 font-bold text-ink">
                  f
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold text-ink">Facebook</span>
                  <span className={`text-xs ${providerConnected('facebook') ? 'text-success-strong' : 'text-subtle'}`}>
                    {providerConnected('facebook') ? t('settings.profile.connected') : t('settings.profile.notConnected')}
                  </span>
                </span>
                {providerConnected('facebook') ? (
                  <Button type="button" variant="secondary" className="h-[38px] px-3.5 text-[13px]" onClick={notConfigured}>
                    {t('settings.profile.disconnect')}
                  </Button>
                ) : (
                  <Button type="button" variant="black" className="h-[38px] px-3.5 text-[13px]" onClick={notConfigured}>
                    {t('settings.profile.connect')}
                  </Button>
                )}
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === 'entreprise' ? (
          <section className="flex flex-col gap-4.5 rounded-panel bg-surface p-6 shadow-card">
            <h2 className="text-lg font-bold text-ink">{t('settings.company.title')}</h2>
            <CompanyFields
              draft={companyDraft}
              onChange={setCompanyDraft}
              logoUrl={company?.logo_url ?? null}
              onLogoChange={handleLogoChange}
              canEditLogo={can('settings.manage')}
              idPrefix="entreprise-desktop"
              t={t}
            />
          </section>
        ) : null}

        {activeTab === 'preferences' ? (
          <section className="flex flex-col rounded-panel bg-surface px-6 py-0.5 shadow-card">
            {canManageSettings ? (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-divider py-4.5">
                  <span className="flex flex-[1_1_240px] flex-col gap-0.5">
                    <label htmlFor="pref-devise" className="text-[15px] font-bold text-ink">
                      {t('settings.preferences.currency')}
                    </label>
                    <span className="text-[13px] text-subtle">{t('settings.preferences.currencyHelp')}</span>
                  </span>
                  <select
                    id="pref-devise"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="h-[46px] min-w-[200px] rounded-field border border-line-strong bg-surface px-3 text-sm text-ink"
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-b border-divider py-4.5">
                  <span className="flex flex-[1_1_240px] flex-col gap-0.5">
                    <span className="text-[15px] font-bold text-ink">{t('settings.preferences.lowStockThreshold')}</span>
                    <span className="text-[13px] text-subtle">{t('settings.preferences.lowStockThresholdHelp')}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setThreshold((v) => Math.max(0, v - 1))}
                      aria-label={t('settings.preferences.decreaseThreshold')}
                      className="flex size-[42px] items-center justify-center rounded-full border border-line-strong bg-surface text-lg font-bold text-ink"
                    >
                      −
                    </button>
                    <span aria-live="polite" className="w-10 text-center text-lg font-extrabold text-ink">
                      {threshold}
                    </span>
                    <button
                      type="button"
                      onClick={() => setThreshold((v) => v + 1)}
                      aria-label={t('settings.preferences.increaseThreshold')}
                      className="flex size-[42px] items-center justify-center rounded-full bg-brand-500 text-lg font-bold text-white"
                    >
                      +
                    </button>
                  </span>
                </div>
              </>
            ) : null}

            <div className="flex flex-wrap items-center gap-3 border-b border-divider py-4.5">
              <span className="flex flex-[1_1_240px] flex-col gap-0.5">
                <label htmlFor="pref-langue" className="text-[15px] font-bold text-ink">
                  {t('settings.preferences.language')}
                </label>
                <span className="text-[13px] text-subtle">{t('settings.preferences.languageHelp')}</span>
              </span>
              <select
                id="pref-langue"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'fr' | 'en')}
                className="h-[46px] min-w-[200px] rounded-field border border-line-strong bg-surface px-3 text-sm text-ink"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 py-4.5">
              <span className="flex flex-[1_1_240px] flex-col gap-0.5">
                <span className="text-[15px] font-bold text-ink">{t('settings.preferences.theme')}</span>
                <span className="text-[13px] text-subtle">{t('settings.preferences.themeHelp')}</span>
              </span>
              <span role="group" aria-label={t('settings.preferences.theme')} className="flex gap-1 rounded-[22px] bg-surface-soft p-1">
                {THEME_OPTIONS.map((opt) => {
                  const active = mountedTheme ? (theme ?? 'system') === opt.id : opt.id === 'system'
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTheme(opt.id)}
                      className={`min-h-[38px] rounded-full px-4 text-[13px] ${
                        active ? 'bg-surface font-bold text-ink shadow-seg' : 'bg-transparent font-semibold text-ink-3'
                      }`}
                    >
                      {t(opt.labelKey)}
                    </button>
                  )
                })}
              </span>
            </div>

            {/* Outil de développement, jamais affiché en production — pas de clé i18n (i18n:allow sur chaque ligne, texte volontairement non traduit). */}
            {process.env.NODE_ENV !== 'production' ? (
              <div className="flex flex-wrap items-center gap-3 border-t border-divider py-4.5">
                <span className="flex flex-[1_1_240px] flex-col gap-0.5">
                  <span className="text-[15px] font-bold text-ink">Pseudo-langue xx (dev)</span> {/* i18n:allow */}
                  <span className="text-[13px] text-subtle">
                    Entoure chaque texte traduit — tout texte sans crochets est en dur, non traduit. {/* i18n:allow */}
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pseudoMode}
                  onClick={togglePseudoMode}
                  className={`flex min-h-[38px] items-center rounded-full px-4 text-[13px] font-bold ${
                    pseudoMode ? 'bg-brand-500 text-white' : 'border border-line-strong bg-surface text-ink'
                  }`}
                >
                  {pseudoMode ? 'On' : 'Off'}
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {activeTab === 'ticket' ? (
          <section className="flex flex-col gap-4.5 rounded-panel bg-surface p-6 shadow-card">
            <h2 className="text-lg font-bold text-ink">{t('settings.tabs.receipt')}</h2>
            <ReceiptSettingsFields
              draft={receiptDraft}
              onChange={setReceiptDraft}
              company={company}
              idPrefix="ticket-desktop"
              t={t}
              language={language}
              currency={settings?.currency}
              readOnly={receiptReadOnly}
            />
          </section>
        ) : null}

        {activeTab === 'securite' ? (
          <div className="flex flex-wrap items-start gap-5">
            <section className="flex flex-[3_1_420px] flex-col gap-4 rounded-panel bg-surface p-6 shadow-card">
              <h2 className="text-lg font-bold text-ink">{t('settings.security.changePassword')}</h2>
              <PasswordForm idPrefix="securite-desktop" t={t} />
            </section>
            <section className="flex flex-[3_1_420px] flex-col gap-4 rounded-panel bg-surface p-6 shadow-card">
              <h2 className="text-lg font-bold text-ink">{t('settings.devices.title')}</h2>
              <ConnectedDevices />
            </section>
            <section className="flex flex-[2_1_300px] flex-col gap-3 rounded-panel border border-danger-border bg-surface p-6 shadow-card">
              <h2 className="text-lg font-bold text-danger-strong">{t('settings.security.dangerZone')}</h2>
              <button
                type="button"
                onClick={() => setLogoutDialogOpen(true)}
                className="flex min-h-[46px] items-center justify-center rounded-full border border-line-strong text-sm font-bold text-ink"
              >
                {t('nav.logout')}
              </button>
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDeleteDialogOpen(true)}
                    className="flex min-h-[46px] items-center justify-center rounded-full bg-danger-bg text-sm font-bold text-danger-strong"
                  >
                    {t('settings.security.deleteAccount')}
                  </button>
                  <span className="text-xs leading-relaxed text-subtle">
                    {t('settings.security.deleteAccountWarning')}
                  </span>
                </>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>

      {/* ============================= MOBILE (< 768px / md) ============================= */}
      <div className="flex flex-col gap-5 md:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={homeRouteForUser(user)}
            aria-label={t('settings.mobile.backAria')}
            className="flex size-11 items-center justify-center rounded-full border border-line bg-surface text-ink"
          >
            <ChevronLeft className="size-[22px]" strokeWidth={2} />
          </Link>
          <h1 className="text-[22px] font-bold text-ink">{t('settings.pageTitle')}</h1>
        </div>

        <div className="flex items-center gap-3.5 rounded-tile border border-line bg-surface p-4">
          <MediaImage
            src={user?.profile_image}
            alt=""
            sizes="56px"
            className="size-14 shrink-0 rounded-full bg-brand-500 text-lg font-bold text-white"
            fallback={avatarInitials}
          />
          {/* min-w-0 + truncate : un e-mail long est coupé avec « … » au lieu de pousser le bouton hors de l'écran. */}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-base font-bold text-ink">{sourceFullName || user?.username}</span>
            <span className="truncate text-[13px] text-subtle" title={user?.email ?? user?.username}>{user?.email ?? user?.username}</span>
          </span>
          <button
            type="button"
            onClick={() => setMobileEditProfileOpen(true)}
            className="flex min-h-10 shrink-0 items-center rounded-[10px] border border-line-strong px-3 text-[13px] font-semibold text-ink"
          >
            {t('settings.mobile.edit')}
          </button>
        </div>

        {canManageSettings || canManageTeam ? (
          <>
            <div className="flex flex-col gap-2">
              <h2 className="mx-1 text-xs font-bold uppercase tracking-wide text-subtle">{t('settings.mobile.companySection')}</h2>
              <div className="flex flex-col rounded-tile border border-line bg-surface">
                {canManageSettings ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMobileCompanyOpen(true)}
                      className="flex min-h-14 items-center gap-3 border-b border-divider px-4 text-left"
                    >
                      <span className="flex flex-1 flex-col gap-0.5">
                        <span className="text-[15px] font-semibold text-ink">{t('settings.company.title')}</span>
                        <span className="text-xs text-subtle">{t('settings.company.mobileSubtitle')}</span>
                      </span>
                      <ChevronRight className="size-[18px] text-subtle" />
                    </button>
                  </>
                ) : null}
                {canManageTeam ? (
                  <>
                    <Link href="/team" className="flex min-h-14 items-center gap-3 px-4">
                      <span className="flex flex-1 flex-col gap-0.5">
                        <span className="text-[15px] font-semibold text-ink">{t('settings.mobile.collaborators')}</span>
                        <span className="text-xs text-subtle">{t('settings.mobile.collaboratorsCount', { count: collaboratorCount })}</span>
                      </span>
                      <span className="flex">
                        {collaboratorAvatars.map((c, i) => {
                          const cycle = AVATAR_CYCLE[i % AVATAR_CYCLE.length]
                          return (
                            <span key={c.id} className="flex" style={i > 0 ? { marginLeft: -8 } : undefined}>
                              <MediaImage
                                src={c.image}
                                alt=""
                                sizes="28px"
                                className={`size-7 rounded-[14px] border-2 border-surface text-[11px] font-bold ${cycle.bg} ${cycle.text}`}
                                fallback={getInitials(c.name)}
                              />
                            </span>
                          )
                        })}
                      </span>
                      <ChevronRight className="size-[18px] text-subtle" />
                    </Link>
                  </>
                ) : null}
              </div>
            </div>
          </>
        ) : null}

        {canSeeReceipt ? (
          <>
            <div className="flex flex-col gap-2">
              <h2 className="mx-1 text-xs font-bold uppercase tracking-wide text-subtle">{t('settings.tabs.receipt')}</h2>
              <div className="flex flex-col rounded-tile border border-line bg-surface">
                <button
                  type="button"
                  onClick={() => setMobileTicketOpen(true)}
                  className="flex min-h-14 items-center gap-3 px-4 text-left"
                >
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-ink">{t('settings.tabs.receipt')}</span>
                    <span className="text-xs text-subtle">{t('settings.receipt.mobileSubtitle')}</span>
                  </span>
                  <ChevronRight className="size-[18px] text-subtle" />
                </button>
              </div>
            </div>
          </>
        ) : null}

        <div className="flex flex-col gap-2">
          <h2 className="mx-1 text-xs font-bold uppercase tracking-wide text-subtle">{t('settings.tabs.preferences')}</h2>
          <div className="flex flex-col rounded-tile border border-line bg-surface">
            {canManageSettings ? (
              <>
                <div className="flex min-h-14 items-center gap-3 border-b border-divider px-4">
                  <label htmlFor="pref-devise-m" className="flex-1 text-[15px] font-semibold text-ink">
                    {t('settings.preferences.currency')}
                  </label>
                  <select
                    id="pref-devise-m"
                    value={currency}
                    onChange={async (e) => {
                      const value = e.target.value
                      setCurrency(value)
                      try {
                        await updateSettings({ currency: value })
                      } catch {
                        setCurrency(settings?.currency ?? 'FCFA')
                      }
                    }}
                    className="min-h-10 border-0 bg-transparent text-right text-[15px] text-ink-2"
                  >
                    {CURRENCY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex min-h-14 items-center gap-3 border-b border-divider py-1.5 pl-4 pr-3">
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-ink">{t('settings.preferences.lowStockThreshold')}</span>
                    <span className="text-xs text-subtle">{t('settings.preferences.lowStockThresholdHelpShort')}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const value = Math.max(0, threshold - 1)
                        setThreshold(value)
                        try {
                          await updateSettings({ low_stock_threshold: value })
                        } catch {
                          setThreshold(settings?.low_stock_threshold ?? 5)
                        }
                      }}
                      aria-label={t('settings.preferences.decreaseThreshold')}
                      className="flex size-10 items-center justify-center rounded-[10px] border border-line-strong bg-canvas text-lg font-bold text-ink"
                    >
                      −
                    </button>
                    <span aria-live="polite" className="w-8 text-center text-base font-bold text-ink">
                      {threshold}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const value = threshold + 1
                        setThreshold(value)
                        try {
                          await updateSettings({ low_stock_threshold: value })
                        } catch {
                          setThreshold(settings?.low_stock_threshold ?? 5)
                        }
                      }}
                      aria-label={t('settings.preferences.increaseThreshold')}
                      className="flex size-10 items-center justify-center rounded-[10px] border border-line-strong bg-canvas text-lg font-bold text-ink"
                    >
                      +
                    </button>
                  </span>
                </div>
              </>
            ) : null}
            <div className="flex min-h-14 items-center gap-3 border-b border-divider px-4">
              <label htmlFor="pref-langue-m" className="flex-1 text-[15px] font-semibold text-ink">
                {t('settings.preferences.language')}
              </label>
              <select
                id="pref-langue-m"
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'fr' | 'en')}
                className="min-h-10 border-0 bg-transparent text-right text-[15px] text-ink-2"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-h-14 items-center gap-3 px-4">
              <span id="dark-mode-label" className="flex-1 text-[15px] font-semibold text-ink">
                {t('settings.preferences.themeDarkModeToggle')}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={mountedTheme ? resolvedTheme === 'dark' : false}
                aria-labelledby="dark-mode-label"
                onClick={() => setTheme((mountedTheme ? resolvedTheme : 'light') === 'dark' ? 'light' : 'dark')}
                className="flex p-[3px]"
                style={{
                  width: 52,
                  height: 32,
                  borderRadius: 16,
                  justifyContent: mountedTheme && resolvedTheme === 'dark' ? 'flex-end' : 'flex-start',
                  background: mountedTheme && resolvedTheme === 'dark' ? 'var(--color-brand-500)' : 'var(--toggle-off)',
                }}
              >
                <span
                  className="rounded-full bg-white"
                  style={{ width: 26, height: 26, boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }}
                />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="mx-1 text-xs font-bold uppercase tracking-wide text-subtle">{t('settings.mobile.accountSection')}</h2>
          <div className="flex flex-col rounded-tile border border-line bg-surface">
            <Link href="/notifications" className="flex min-h-14 items-center gap-3 border-b border-divider px-4">
              <span className="flex-1 text-[15px] font-semibold text-ink">{t('nav.notifications')}</span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-brand-100 px-2.5 py-[3px] text-xs font-bold text-brand-700">
                  {unreadCount}
                </span>
              ) : null}
              <ChevronRight className="size-[18px] text-subtle" />
            </Link>
            <button
              type="button"
              onClick={() => setMobilePasswordOpen(true)}
              className="flex min-h-14 items-center gap-3 border-b border-divider px-4 text-left"
            >
              <span className="flex-1 text-[15px] font-semibold text-ink">{t('settings.security.changePassword')}</span>
              <ChevronRight className="size-[18px] text-subtle" />
            </button>
            <button
              type="button"
              onClick={() => setMobileDevicesOpen(true)}
              className="flex min-h-14 items-center gap-3 border-b border-divider px-4 text-left"
            >
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-ink">{t('settings.devices.title')}</span>
                <span className="text-xs text-subtle">{t('settings.devices.mobileSubtitle')}</span>
              </span>
              <ChevronRight className="size-[18px] text-subtle" />
            </button>
            <button
              type="button"
              onClick={() => setLogoutDialogOpen(true)}
              className="flex min-h-14 items-center px-4 text-left text-[15px] font-bold text-danger"
            >
              {t('nav.logout')}
            </button>
          </div>
        </div>
      </div>

      {/* ============================= Bottom sheets (mobile) ============================= */}
      <Sheet open={mobileEditProfileOpen} onOpenChange={setMobileEditProfileOpen}>
        <SheetContent side="bottom" className="rounded-t-[28px] border-0 bg-surface p-5 pb-8">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg font-bold text-ink">{t('settings.profile.editProfile')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ProfileFields
              fullName={fullName}
              onFullNameChange={setFullName}
              email={email}
              onEmailChange={setEmail}
              avatarLabel={avatarInitials}
              photoUrl={user?.profile_image ?? null}
              onPhotoChange={handlePhotoChange}
              idPrefix="profil-mobile"
              t={t}
            />
          </div>
          <Button
            type="button"
            variant="primary"
            className="mt-5 w-full"
            disabled={!profileDirty || saving}
            onClick={async () => {
              await handleSave()
              setMobileEditProfileOpen(false)
            }}
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {t('common.save')}
          </Button>
        </SheetContent>
      </Sheet>

      <Sheet open={mobileCompanyOpen} onOpenChange={setMobileCompanyOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] border-0 bg-surface p-5 pb-8">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg font-bold text-ink">{t('settings.company.title')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <CompanyFields
              draft={companyDraft}
              onChange={setCompanyDraft}
              logoUrl={company?.logo_url ?? null}
              onLogoChange={handleLogoChange}
              canEditLogo={can('settings.manage')}
              idPrefix="entreprise-mobile"
              t={t}
            />
          </div>
          <Button
            type="button"
            variant="primary"
            className="mt-5 w-full"
            disabled={!companyDirty || saving}
            onClick={async () => {
              setSaving(true)
              try {
                await updateCompany(companyDraft)
                await queryClient.invalidateQueries({ queryKey: keys.settings.company() })
                toast.success(t('settings.saveSuccess'))
                setMobileCompanyOpen(false)
              } catch (error) {
                toast.error(error instanceof Error ? error.message : t('settings.saveFailed'))
                setCompanyDraft(sourceCompanyDraft)
              } finally {
                setSaving(false)
              }
            }}
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {t('common.save')}
          </Button>
        </SheetContent>
      </Sheet>

      <Sheet open={mobileTicketOpen} onOpenChange={setMobileTicketOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] border-0 bg-surface p-5 pb-8">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg font-bold text-ink">{t('settings.tabs.receipt')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ReceiptSettingsFields
              draft={receiptDraft}
              onChange={setReceiptDraft}
              company={company}
              idPrefix="ticket-mobile"
              t={t}
              language={language}
              currency={settings?.currency}
              readOnly={receiptReadOnly}
            />
          </div>
          {receiptReadOnly ? null : (
            <Button
              type="button"
              variant="primary"
              className="mt-5 w-full"
              disabled={!receiptDirty || saving}
              onClick={async () => {
                setSaving(true)
                try {
                  const updated = await updateReceiptSettings(receiptDraft)
                  setReceiptDraft(updated)
                  await queryClient.invalidateQueries({ queryKey: keys.settings.receipt() })
                  toast.success(t('settings.saveSuccess'))
                  setMobileTicketOpen(false)
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : t('settings.saveFailed'))
                  setReceiptDraft(receiptSettingsData ?? DEFAULT_RECEIPT_SETTINGS)
                } finally {
                  setSaving(false)
                }
              }}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {t('common.save')}
            </Button>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={mobilePasswordOpen} onOpenChange={setMobilePasswordOpen}>
        <SheetContent side="bottom" className="rounded-t-[28px] border-0 bg-surface p-5 pb-8">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg font-bold text-ink">{t('settings.security.changePassword')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <PasswordForm idPrefix="securite-mobile" onSuccess={() => setMobilePasswordOpen(false)} t={t} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={mobileDevicesOpen} onOpenChange={setMobileDevicesOpen}>
        <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-[28px] border-0 bg-surface p-5 pb-8">
          <SheetHeader className="p-0">
            <SheetTitle className="text-lg font-bold text-ink">{t('settings.devices.title')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ConnectedDevices />
          </div>
        </SheetContent>
      </Sheet>

      {/* ============================= Dialogues ============================= */}
      <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('nav.logoutConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('nav.logoutConfirmDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmLogout}>{t('nav.logout')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open)
          if (!open) setDeleteConfirmText('')
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('settings.security.deleteAccountConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('settings.security.deleteAccountConfirmDescription', { name: company?.name ?? '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <input
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder={company?.name ?? t('settings.security.deleteAccountPlaceholder')}
            className="h-12 rounded-field border border-line-strong px-3.5 text-[15px] text-ink"
          />
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!company?.name || deleteConfirmText !== company.name}
              onClick={() => {
                setDeleteDialogOpen(false)
                toast.error(t('settings.security.deleteAccountNotAvailable'))
              }}
            >
              {t('settings.security.deleteAccountConfirmButton')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

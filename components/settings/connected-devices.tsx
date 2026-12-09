'use client'

import * as React from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Smartphone } from 'lucide-react'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useLanguage } from '@/lib/i18n/context/LanguageContext'
import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { formatRelative } from '@/lib/i18n/format'
import { keys } from '@/lib/query-keys'
import { getDevices, revokeDevice, type ConnectedDevice } from '@/lib/services/devices'

function platformKey(platform: string | null): 'android' | 'ios' | 'other' {
  const p = (platform ?? '').toLowerCase()
  if (p === 'android') return 'android'
  if (p === 'ios') return 'ios'
  return 'other'
}

/**
 * « Appareils connectés » : téléphones connectés au compte avec l'app Waelly
 * (GET /api/auth/devices), du plus récemment utilisé au plus ancien, et
 * « Déconnecter » (DELETE /api/auth/devices/{id}) après confirmation — la
 * fenêtre reste ouverte pendant l'appel et montre l'erreur s'il échoue
 * (ConfirmDialog). Les ventes en attente sur le téléphone ne sont jamais
 * perdues : il devra seulement se reconnecter.
 */
export function ConnectedDevices() {
  const { t } = useTranslation()
  const { language } = useLanguage()
  const queryClient = useQueryClient()
  const [pending, setPending] = React.useState<ConnectedDevice | null>(null)

  const { data: devices, isLoading, isError, refetch } = useQuery({
    queryKey: keys.settings.devices(),
    queryFn: getDevices,
    staleTime: 60 * 1000,
  })

  const subtitle = (device: ConnectedDevice) => {
    const parts = [t(`settings.devices.platform.${platformKey(device.platform)}`)]
    if (device.app_version) parts.push(t('settings.devices.version', { version: device.app_version }))
    const used = device.last_used_at ?? device.created_at
    if (used) parts.push(t('settings.devices.lastUsed', { when: formatRelative(used, language) }))
    return parts.join(' · ')
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[13px] text-subtle">{t('settings.devices.description')}</p>

      {isLoading ? (
        <div className="flex justify-center py-6" aria-busy="true">
          <Loader2 className="size-5 animate-spin text-subtle" aria-label={t('common.loading')} />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-start gap-2 rounded-tile bg-surface-soft px-4 py-3">
          <span className="text-sm font-semibold text-ink">{t('settings.devices.loadError')}</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="flex min-h-10 items-center rounded-[10px] border border-line-strong px-3 text-[13px] font-semibold text-ink"
          >
            {t('common.retry')}
          </button>
        </div>
      ) : !devices || devices.length === 0 ? (
        <p className="rounded-tile bg-surface-soft px-4 py-3 text-sm text-subtle">{t('settings.devices.empty')}</p>
      ) : (
        <ul className="flex flex-col rounded-tile border border-line bg-surface">
          {devices.map((device) => (
            <li key={device.id} className="flex min-h-14 items-center gap-3 border-b border-divider px-4 py-3 last:border-b-0">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink-3">
                <Smartphone className="size-5" aria-hidden="true" />
              </span>
              {/* min-w-0 + break-words : un nom d'appareil long passe à la ligne au lieu de pousser le bouton hors de l'écran ; « Cet appareil » sous le nom, jamais à côté (le nom restait coupé). */}
              <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                <span className="break-words text-[15px] font-semibold text-ink">{device.device_name}</span>
                {device.is_current ? (
                  <span className="rounded-full bg-brand-100 px-2.5 py-[3px] text-xs font-bold text-brand-700">
                    {t('settings.devices.current')}
                  </span>
                ) : null}
                <span className="text-xs text-subtle">{subtitle(device)}</span>
              </span>
              <button
                type="button"
                onClick={() => setPending(device)}
                aria-label={t('settings.devices.disconnectAria', { name: device.device_name })}
                className="flex min-h-10 shrink-0 items-center rounded-[10px] border border-line-strong px-3 text-[13px] font-semibold text-danger"
              >
                {t('settings.devices.disconnect')}
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null)
        }}
        title={t('settings.devices.confirmTitle')}
        description={t('settings.devices.confirmDescription', { name: pending?.device_name ?? '' })}
        confirmLabel={t('settings.devices.disconnect')}
        errorFallback={t('settings.devices.confirmFailed')}
        onConfirm={async () => {
          if (!pending) return
          await revokeDevice(pending.id)
          await queryClient.invalidateQueries({ queryKey: keys.settings.devices() })
          toast.success(t('settings.devices.disconnected'))
        }}
      />
    </div>
  )
}

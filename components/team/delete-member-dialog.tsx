'use client'

import * as React from 'react'

import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { isDeleteConfirmationValid } from '@/lib/team/confirm-delete'
import type { TeamMember } from '@/lib/services/team'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

interface DeleteMemberDialogProps {
  member: TeamMember | null
  onOpenChange: (open: boolean) => void
  /** Appel au serveur ; lève l'erreur pour qu'elle s'affiche dans la fenêtre. */
  onConfirm: () => Promise<void>
}

/**
 * Suppression DÉFINITIVE du compte d'un membre — confirmation forte : il faut
 * retaper son nom (le bouton reste désactivé sinon). À distinguer de
 * « Retirer », qui ne fait que désactiver l'accès. Fenêtre ouverte pendant
 * l'appel, erreur affichée dedans (ConfirmDialog).
 */
function DeleteMemberDialog({ member, onOpenChange, onConfirm }: DeleteMemberDialogProps) {
  const { t } = useTranslation()
  const [typed, setTyped] = React.useState('')
  const name = member?.name ?? ''
  const valid = isDeleteConfirmationValid(typed, name)

  React.useEffect(() => {
    if (!member) setTyped('')
  }, [member])

  return (
    <ConfirmDialog
      open={!!member}
      onOpenChange={onOpenChange}
      title={t('team.deleteConfirmTitle', { name })}
      description={t('team.deleteConfirmDescription', { name })}
      confirmLabel={t('team.actions.deletePermanently')}
      onConfirm={onConfirm}
      errorFallback={t('team.errorDelete')}
      confirmDisabled={!valid}
      // Même bouton qu'avant (`<Button variant="danger">` : rouge clair, h-12).
      confirmClassName="h-12 px-6 bg-danger-bg text-danger-strong"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="team-delete-confirm" className="text-[13px] font-semibold text-ink">
          {t('team.deleteConfirmTypeLabel', { name })}
        </label>
        <input
          id="team-delete-confirm"
          value={typed}
          autoComplete="off"
          onChange={(e) => setTyped(e.target.value)}
          className="h-12 rounded-field border border-line-strong px-3.5 text-sm text-ink"
        />
      </div>
    </ConfirmDialog>
  )
}

export { DeleteMemberDialog }

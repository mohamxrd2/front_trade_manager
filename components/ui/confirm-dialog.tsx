'use client'

import * as React from 'react'
import { Loader2 } from 'lucide-react'

import { useTranslation } from '@/lib/i18n/hooks/useTranslation'
import { cn } from '@/lib/utils'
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

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: React.ReactNode
  description: React.ReactNode
  confirmLabel: React.ReactNode
  /** « Annuler » par défaut (common.cancel). */
  cancelLabel?: React.ReactNode
  /**
   * Appel au serveur. Il doit LEVER une erreur en cas d'échec : la fenêtre
   * reste alors ouverte et affiche le message ; elle ne se ferme qu'en cas
   * de succès. Renvoyer `false` la garde ouverte sans erreur (ex. seconde
   * confirmation affichée à la place de la première).
   */
  onConfirm: () => Promise<void | false>
  /** Message montré si l'erreur levée n'en a pas. */
  errorFallback: string
  /** Bouton d'action désactivé (ex. nom à retaper, raison trop courte). */
  confirmDisabled?: boolean
  /** Contenu entre l'en-tête et les boutons (champ de saisie…). */
  children?: React.ReactNode
  /** Classe du bouton d'action (par défaut : rouge plein d'AlertDialogAction). */
  confirmClassName?: string
}

/**
 * Confirmation qui appelle le serveur : la fenêtre reste ouverte pendant
 * l'appel (indicateur dans le bouton, boutons désactivés — pas de double
 * appui, Échap et clic sur le fond sans effet) et affiche l'erreur DANS la
 * fenêtre si l'appel échoue. Elle ne se ferme qu'en cas de succès.
 *
 * Remplace `AlertDialogAction onClick={…}`, qui ferme la fenêtre dès le clic
 * (comportement Radix) : l'appel partait ensuite et une erreur n'était
 * visible qu'en toast, fenêtre déjà fermée.
 */
function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  errorFallback,
  confirmDisabled = false,
  children,
  confirmClassName,
}: ConfirmDialogProps) {
  const { t } = useTranslation()
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Nouvelle ouverture : pas d'ancienne erreur.
  React.useEffect(() => {
    if (open) setError(null)
  }, [open])

  const run = async (event: React.MouseEvent) => {
    // AlertDialogAction ferme la fenêtre au clic sauf si l'événement est annulé.
    event.preventDefault()
    if (pending || confirmDisabled) return
    setPending(true)
    setError(null)
    try {
      if ((await onConfirm()) !== false) onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : errorFallback)
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && pending) return
        onOpenChange(next)
      }}
    >
      <AlertDialogContent onEscapeKeyDown={(e) => pending && e.preventDefault()} aria-busy={pending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error ? (
          <p role="alert" className="rounded-2xl bg-danger-bg px-3.5 py-3 text-[13px] font-semibold text-danger-strong">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{cancelLabel ?? t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction onClick={run} disabled={pending || confirmDisabled} className={cn('gap-2', confirmClassName)}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : null}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export { ConfirmDialog }

import * as React from 'react'

import { cn } from '@/lib/utils'

interface AuthInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string
  id: string
  error?: string
}

/**
 * Champ texte commun aux 3 pages d'auth (design/DESIGN.md § Connexion).
 * h-52, rayon 16 ordinateur / 14 mobile, 16px (zoom iOS), focus ring brand,
 * erreur rouge avec message annoncé (aria-describedby).
 */
export const AuthInput = React.forwardRef<HTMLInputElement, AuthInputProps>(function AuthInput(
  { label, id, error, className, ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'h-[52px] rounded-[14px] border border-line-strong bg-surface px-4 text-[16px] text-ink outline-none transition-colors placeholder:text-subtle md:rounded-2xl',
          'focus:border-2 focus:border-brand-500 focus:px-[15px] focus:ring-4 focus:ring-[rgba(91,63,230,0.15)]',
          error &&
            'border-2 border-danger px-[15px] focus:border-danger focus:ring-[rgba(217,45,32,0.12)]',
          className
        )}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs font-semibold text-danger-strong">
          {error}
        </p>
      ) : null}
    </div>
  )
})

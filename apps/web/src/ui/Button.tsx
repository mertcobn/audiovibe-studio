import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger'
/** `sm`: tek işaretli kare düğme (+, −). */
type Size = 'md' | 'compact' | 'sm'

const sizes: Record<Size, string> = { md: 'min-h-10 px-3.5', compact: 'min-h-9 px-3', sm: 'size-7' }

const styles: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:opacity-90',
  secondary: 'bg-card text-ink border border-border-strong hover:bg-hover',
  danger: 'bg-card text-danger font-semibold border border-border-strong hover:border-danger hover:bg-danger/10',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-md text-sm ${sizes[size]} transition disabled:cursor-not-allowed disabled:opacity-45 ${styles[variant]} ${className}`}
      {...rest}
    />
  )
}

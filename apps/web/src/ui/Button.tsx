import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost'
type Size = 'md' | 'sm'

const styles: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:opacity-90',
  secondary: 'bg-card text-ink border border-border-strong hover:bg-hover',
  ghost: 'text-ink-soft hover:bg-hover',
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
      className={`inline-flex items-center justify-center gap-2 rounded-md text-sm ${size === 'sm' ? 'size-7' : 'min-h-10 px-3.5'} transition disabled:cursor-not-allowed disabled:opacity-45 ${styles[variant]} ${className}`}
      {...rest}
    />
  )
}

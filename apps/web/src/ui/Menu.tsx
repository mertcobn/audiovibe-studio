import { useEffect, useRef, useState } from 'react'

export interface MenuItem { label: string; onSelect?: () => void; disabled?: boolean; note?: string }

/** Düğmeye basınca açılan küçük menü. Dışarı tıklayınca ya da Esc ile kapanır. */
export function MenuButton({ label, items, align = 'left', className = '' }: { label: string; items: MenuItem[]; align?: 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={className}>
        {label} <span aria-hidden className="text-xs text-muted">▾</span>
      </button>
      {open && (
        <div role="menu" aria-label={label}
          className={`absolute top-full z-50 mt-1 flex min-w-60 flex-col whitespace-nowrap rounded-md border border-border-strong bg-card py-1 text-sm shadow-lg ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" aria-label={item.label} disabled={item.disabled}
              onClick={() => { setOpen(false); item.onSelect?.() }}
              className="flex items-center gap-3 px-3 py-1.5 text-left text-ink hover:bg-hover disabled:text-muted disabled:hover:bg-transparent">
              <span className="flex-1 whitespace-nowrap">{item.label}</span>
              {item.note && <span className="text-xs text-muted">{item.note}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

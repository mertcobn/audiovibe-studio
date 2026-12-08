import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export interface MenuItem { label: string; onSelect?: () => void; disabled?: boolean; note?: string }

/** Düğmeye basınca açılan küçük menü. Dışarı tıklayınca ya da Esc ile kapanır. */
export function MenuButton({ label, items, align = 'left', className = '' }: { label: string; items: MenuItem[]; align?: 'left' | 'right'; className?: string }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)

  // Menü sayfanın üstünde sabit konumda açılır: kenar çubuğu gibi dar ve kesen kutulara takılmaz, ekrandan taşmaz.
  useLayoutEffect(() => {
    if (!open || !button.current || !list.current) return
    const b = button.current.getBoundingClientRect()
    const w = list.current.offsetWidth
    const wanted = align === 'right' ? b.right - w : b.left
    setPos({ left: Math.max(8, Math.min(wanted, window.innerWidth - w - 8)), top: b.bottom + 4 })
  }, [open, align])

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
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => { setPos(null); setOpen((o) => !o) }} className={className}>
        {label} <span aria-hidden className="text-xs text-muted">▾</span>
      </button>
      {open && (
        <div ref={list} role="menu" aria-label={label} style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
          className="fixed z-50 flex min-w-60 flex-col whitespace-nowrap rounded-md border border-border-strong bg-card py-1 text-sm shadow-lg">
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

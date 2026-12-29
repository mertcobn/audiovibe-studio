import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'

export interface MenuItem { label: string; onSelect?: () => void; disabled?: boolean; note?: string }

/** Menüde ok tuşlarıyla gezinme: açık öğeler arasında döner (Home/End baş ve son). */
export function moveInMenu(e: KeyboardEvent<HTMLElement>, menu: HTMLElement | null) {
  if (!menu || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
  const items = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')]
  if (items.length === 0) return
  e.preventDefault()
  const at = items.indexOf(document.activeElement as HTMLElement)
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1
    : (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
  items[at < 0 && e.key === 'ArrowUp' ? items.length - 1 : next].focus()
}

/**
 * Düğmeye basınca açılan küçük menü. Açılınca odak ilk öğeye geçer, oklar gezer; Esc kapatıp odağı düğmeye verir,
 * Tab ve dışarı tıklama kapatır.
 */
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

  // konumu belli olunca (gizliyken odak alamaz) ilk açık öğeye
  const placed = open && pos !== null
  useEffect(() => {
    if (placed) list.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
  }, [placed])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [open])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'Tab') setOpen(false)
    else moveInMenu(e, list.current)
  }

  return (
    <div ref={box} className="relative" onKeyDown={open ? onKey : undefined}>
      <button ref={button} type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => { setPos(null); setOpen((o) => !o) }} className={className}>
        {label} <span aria-hidden className="text-xs text-muted">▾</span>
      </button>
      {open && (
        <div ref={list} role="menu" aria-label={label} style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
          className="fixed z-50 flex min-w-60 flex-col whitespace-nowrap rounded-md border border-border-strong bg-card py-1 text-sm shadow-lg">
          {items.map((item) => (
            <button key={item.label} type="button" role="menuitem" aria-label={item.label} disabled={item.disabled}
              onClick={() => { setOpen(false); item.onSelect?.() }}
              className="flex items-center gap-3 px-3 py-1.5 text-left text-ink hover:bg-hover focus-visible:bg-hover disabled:text-muted disabled:hover:bg-transparent">
              <span className="flex-1 whitespace-nowrap">{item.label}</span>
              {item.note && <span className="text-xs text-muted">{item.note}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

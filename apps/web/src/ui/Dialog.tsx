import { useEffect, useId, useRef, type ReactNode } from 'react'
import { focusables, trapTab } from './focus'

/**
 * Basit onay penceresi. Esc ve dışarı tıklama kapatır. Açılınca odak içine girer (kendiliğinden odaklanan alan
 * yoksa ilk düğmeye: çoğunlukla Vazgeç), Tab içinde döner, kapanınca odak açan düğmeye geri gelir.
 */
export function Dialog({ title, children, actions, onClose }: { title: string; children?: ReactNode; actions: ReactNode; onClose: () => void }) {
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const root = box.current
    if (root && !root.contains(document.activeElement)) (focusables(root)[0] ?? root).focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      else if (root) trapTab(e, root)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (before?.isConnected) before.focus()
    }
  }, [])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className="w-full max-w-md rounded-lg border border-border bg-card p-5 shadow-[var(--shadow)]">
        <h2 id={id} className="text-lg font-semibold">{title}</h2>
        {children && <div className="mt-2 text-sm text-ink-soft">{children}</div>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">{actions}</div>
      </div>
    </div>
  )
}

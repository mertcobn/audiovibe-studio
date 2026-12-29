/**
 * Tam ekran sekme alanının tamamına uygulanır (Mert, 13 Aralık 2026): tam ekrandayken sekme değişince tam ekran
 * sürer, sağ/sol ok tuşları sekmeler arasında gezer. Cihaz görünümü (`FitFrame`) ve Sahne düğmesi bu alanı
 * tam ekrana alır; alan yoksa (tek başına çizilen bir görünüm) kendi kutusunu alır.
 */
import { createContext, useContext, useEffect, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'

const HostContext = createContext<RefObject<HTMLElement | null> | null>(null)
export const FullscreenHost = HostContext.Provider

/** Tam ekrana alınacak öğe: sekme alanı, yoksa verilen kendi kutusu. */
function target(host: RefObject<HTMLElement | null> | null, own?: RefObject<HTMLElement | null>): HTMLElement | null {
  return host?.current ?? own?.current ?? null
}

/**
 * iPhone'da (Safari) Fullscreen API yok: öğe sayfayı kaplar (`data-pseudo-full`, `index.css`). Aynı
 * `fullscreenchange` olayı gönderilir; dinleyenler gerçek tam ekrandaki gibi davranır.
 */
let pseudo: HTMLElement | null = null

/** Tam ekrandaki öğe: tarayıcınınki ya da sayfayı kaplayan. */
export function fullscreenElement(): Element | null {
  if (pseudo && !pseudo.isConnected) pseudo = null // sayfadan çıkıldı
  return (typeof document === 'undefined' ? null : document.fullscreenElement) ?? pseudo
}

function setPseudo(el: HTMLElement | null) {
  pseudo?.removeAttribute('data-pseudo-full')
  pseudo = el
  el?.setAttribute('data-pseudo-full', '')
  document.dispatchEvent(new Event('fullscreenchange'))
}

// Esc, gerçek tam ekrandaki gibi çıkarır.
if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pseudo) setPseudo(null) })

/** `el` ya da sekme alanı tam ekranda mı; değişince yeniden çizer. */
export function useFullscreen(own?: RefObject<HTMLElement | null>): { full: boolean; toggle: () => void } {
  const host = useContext(HostContext)
  const check = () => {
    const el = fullscreenElement()
    return !!el && (el === host?.current || el === own?.current)
  }
  const [full, setFull] = useState(false)
  useEffect(() => {
    const onChange = () => setFull(check())
    onChange()
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const toggle = () => {
    if (fullscreenElement() === pseudo && pseudo) setPseudo(null)
    else if (document.fullscreenElement) void document.exitFullscreen?.()
    else {
      const el = target(host, own)
      if (!el) return
      if (typeof el.requestFullscreen === 'function') void el.requestFullscreen()
      else setPseudo(el)
    }
  }
  return { full, toggle }
}

/** Ok tuşu bir denetimin mi (fader, knob, yazı alanı, Rio ön paneli): öyleyse sekme değişmez. */
export function keyBelongsToControl(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return true
  const t = e.target instanceof Element ? e.target : null
  if (!t) return false
  if (t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true
  return !!t.closest('[role="slider"], [role="spinbutton"], [role="menu"], [role="listbox"]')
}

/** Tam ekran düğmesi (cihaz görünümlerindekiyle aynı). */
export function FullscreenButton({ full, onToggle }: { full: boolean; onToggle: () => void }) {
  const { t } = useTranslation()
  const label = full ? t('fit.exitFullscreen') : t('fit.fullscreen')
  return (
    <button type="button" onClick={onToggle} aria-label={label} title={label}
      className="grid size-9 place-items-center rounded-md bg-overlay text-overlay-ink shadow-lg ring-1 ring-[var(--overlay-ring)] hover:bg-overlay-hover">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
        {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
      </svg>
    </button>
  )
}

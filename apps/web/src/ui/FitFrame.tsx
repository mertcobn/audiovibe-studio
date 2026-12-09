import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { approach, FIT, panBy, transformOf, zoomAt, type View } from './zoom'

/** Ctrl + / Ctrl − step. */
const ZOOM_STEP = 1.25
/** Share of the way to the target per frame: a mouse wheel notch glides instead of jumping. */
const GLIDE = 0.35

/** İçeriğin (w × h) kutuya (cw × ch) sığması için ölçek. */
export function fitScale(cw: number, ch: number, w: number, h: number): number {
  if (cw <= 0 || ch <= 0) return 0
  return Math.min(cw / w, ch / h)
}

/**
 * Sabit boyutta çizilen bir görüntüyü (ör. CL5 konsolu 2546 × 1438) bulunduğu alana sığdırır.
 * Sağ altta tam ekran düğmesi (yanında `controls`, ör. ön/arka çevirme); tam ekranda da ekrana sığar. `overlay` ölçeklenmeden üstte durur
 * (ör. Rio'nun jak menüsü), tam ekranda da görünür.
 * Tam ekranda yakınlaştırma (Mert, 9 Aralık 2026): iki parmakla sıkıştırma ya da Ctrl + tekerlek imlecin
 * olduğu yere yakınlaşır (Ctrl + / − / 0 da). Yakınken iki parmakla kaydırma ya da tekerlek görüntüyü
 * gezdirir (knob'lar sürükleyerek döner); sığdırılmışken tekerlek knob'lara kalır. Orta tuşla sürükleme
 * de gezdirir. Yakınken köşede yalnız yakınlık yazar; tıklayınca sığdırır. Görüntü React'e uğramadan,
 * kare kare taşınır (akıcı olsun diye).
 */
export function FitFrame({ width, height, children, overlay, controls }: { width: number; height: number; children: ReactNode; overlay?: ReactNode; controls?: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [full, setFull] = useState(false)
  /** Shown zoom, %; updated when the target changes (not every frame). */
  const [zoom, setZoom] = useState(100)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const s = fitScale(box.w, box.h, width, height)
  const geo = useRef({ box, s, fit: { w: width * s, h: height * s }, full })
  geo.current = { box, s, fit: { w: width * s, h: height * s }, full }
  const cur = useRef<View>(FIT)
  const target = useRef<View>(FIT)
  const frame = useRef(0)

  const paint = () => {
    const el = content.current
    if (el) el.style.transform = transformOf(cur.current, geo.current.s, geo.current.box, width, height)
  }
  const tick = () => {
    cur.current = approach(cur.current, target.current, GLIDE)
    paint()
    frame.current = cur.current === target.current ? 0 : requestAnimationFrame(tick)
  }
  /** New target: `glide` animates there, otherwise it is there at once (pinch and two-finger scroll follow the fingers). */
  const go = (v: View, glide: boolean) => {
    target.current = v
    setZoom(Math.round(v.z * 100))
    if (!glide) {
      cancelAnimationFrame(frame.current)
      frame.current = 0
      cur.current = v
      paint()
    } else if (!frame.current) frame.current = requestAnimationFrame(tick)
  }
  const goRef = useRef(go)
  goRef.current = go

  // Size or fit changed: repaint where we are.
  useLayoutEffect(paint)
  // Another drawing (front ↔ rear): start from the whole of it.
  const size = `${width}x${height}`
  const lastSize = useRef(size)
  useLayoutEffect(() => {
    if (lastSize.current === size) return
    lastSize.current = size
    goRef.current(FIT, false)
  }, [size])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  useEffect(() => {
    const onChange = () => {
      setFull(document.fullscreenElement === ref.current)
      // Tam ekrandan çıkınca sığdırılmış görünüme döner.
      goRef.current(FIT, false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  // Tekerlek: knob'lardan önce yakalanır (capture). Sıkıştırma tarayıcıda Ctrl + tekerlek olarak gelir.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      // fader ve knob üstünde iki parmak onları çevirir; başka yerde görüntüyü kaydırır
      if (!(e.ctrlKey || e.metaKey) && (e.target as Element | null)?.closest?.('[data-wheel]')) {
        e.preventDefault()
        return
      }
      const { box, fit, full } = geo.current
      if (!full) return
      const zoomed = target.current.z > 1
      if (!(e.ctrlKey || e.metaKey) && !zoomed) return // sığdırılmışken tekerlek knob'ların
      e.preventDefault()
      e.stopPropagation()
      const lines = e.deltaMode === 1 ? 16 : 1
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect()
        const notch = Math.abs(e.deltaY * lines) >= 40 // fare tekerleği: büyük adımlar, kayarak
        goRef.current(zoomAt(target.current, Math.exp(-e.deltaY * lines * 0.01 * (notch ? 0.25 : 1)), e.clientX - r.left, e.clientY - r.top, box, fit), notch)
      } else {
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
        const dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY
        goRef.current(panBy(target.current, -dx * lines, -dy * lines, box, fit), false)
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => el.removeEventListener('wheel', onWheel, { capture: true })
  }, [])

  // Ctrl + / Ctrl − / Ctrl 0 tam ekranda tarayıcının değil, görüntünün yakınlığı.
  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return
      const { box, fit } = geo.current
      const f = e.key === '+' || e.key === '=' ? ZOOM_STEP : e.key === '-' ? 1 / ZOOM_STEP : e.key === '0' ? 0 : null
      if (f === null) return
      e.preventDefault()
      goRef.current(f === 0 ? FIT : zoomAt(target.current, f, box.w / 2, box.h / 2, box, fit), true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [full])

  // Orta tuşla sürükleme gezdirir (cihazlar orta tuşu kullanmaz).
  const drag = useRef<{ x: number; y: number } | null>(null)
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!full || e.button !== 1) return
    e.preventDefault()
    e.stopPropagation()
    drag.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    goRef.current(panBy(target.current, e.clientX - d.x, e.clientY - d.y, box, geo.current.fit), false)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onUp = () => { drag.current = null }

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.()
    else void ref.current?.requestFullscreen?.()
  }

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden rounded-lg bg-[#08090b]"
      onPointerDownCapture={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div ref={content} style={{ position: 'absolute', left: 0, top: 0, width, height, transformOrigin: '0 0', willChange: 'transform' }}>
        {children}
      </div>
      {overlay}
      <div className="absolute bottom-3 right-3 flex items-center gap-2">
        {full && zoom > 100 && (
          <button type="button" onClick={() => go(FIT, true)} aria-label={t('fit.zoomFit')} title={t('fit.zoomFit')}
            className="h-9 rounded-md bg-[#16181b] px-2.5 text-sm tabular-nums text-white shadow-lg ring-1 ring-white/20 hover:bg-[#2a2d33]">
            %{zoom}
          </button>
        )}
        {controls}
        <button
          type="button"
          onClick={toggle}
          aria-label={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
          title={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
          className="grid size-9 place-items-center rounded-md bg-[#16181b] text-white shadow-lg ring-1 ring-white/20 hover:bg-[#2a2d33]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
          </svg>
        </button>
      </div>
    </div>
  )
}

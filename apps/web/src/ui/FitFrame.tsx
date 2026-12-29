import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FullscreenButton, useFullscreen } from './fullscreen'
import { approach, centreOn, FIT, panBy, transformOf, viewportOf, zoomAt, type View } from './zoom'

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
 * Mert, 19 Aralık 2026: yakınlaştırma tam ekran dışında da çalışır (sıkıştırma tarayıcının sayfa yakınlaşması
 * olmasın, kenarda sayfa geri gitmesin); cihazın üstünde yana iki parmak hiç sayfayı geri götürmez. Fare ve
 * klavye için köşede − / + ve yakınken küçük bir harita (tıkla ya da sürükle), Shift + oklar ve boşluk + sürükleme
 * gezdirir.
 */
export function FitFrame({ width, height, children, overlay, controls }: { width: number; height: number; children: ReactNode; overlay?: ReactNode; controls?: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  // Tam ekran sekme alanının tamamına uygulanır (sekme değişince sürsün diye); alan yoksa kendi kutusu.
  const { full, toggle } = useFullscreen(ref)
  /** The target view (zoom %, navigator); updated when the target changes, not every frame. */
  const [view, setView] = useState<View>(FIT)
  const zoom = Math.round(view.z * 100)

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
    setView(v)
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
    // Tam ekrana girince ya da çıkınca sığdırılmış görünüme döner.
    const onChange = () => goRef.current(FIT, false)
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
      const { box, fit } = geo.current
      const zoomed = target.current.z > 1
      // yana iki parmak (MacBook): tarayıcının "geri" hareketi olmasın, sığdırılmışken de
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY)
      if (!(e.ctrlKey || e.metaKey) && !zoomed) {
        if (sideways) e.preventDefault()
        return // sığdırılmışken dikey tekerlek sayfayı kaydırır
      }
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
    // Safari'nin sıkıştırması (gesture olayları): sayfa değil görüntü yakınlaşır
    let last = 1
    const onGesture = (e: Event) => {
      e.preventDefault()
      const g = e as Event & { scale?: number; clientX?: number; clientY?: number }
      if (e.type === 'gesturestart') { last = 1; return }
      if (e.type !== 'gesturechange' || !g.scale) return
      const r = el.getBoundingClientRect()
      const { box, fit } = geo.current
      goRef.current(zoomAt(target.current, g.scale / last, (g.clientX ?? r.left + box.w / 2) - r.left, (g.clientY ?? r.top + box.h / 2) - r.top, box, fit), false)
      last = g.scale
    }
    el.addEventListener('wheel', onWheel, { passive: false, capture: true })
    for (const t of ['gesturestart', 'gesturechange', 'gestureend']) el.addEventListener(t, onGesture, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true })
      for (const t of ['gesturestart', 'gesturechange', 'gestureend']) el.removeEventListener(t, onGesture)
    }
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

  // Shift + oklar yakınken görüntüyü gezdirir (tam ekranda ya da imleç cihazın üstündeyken); boşluk basılıyken
  // sol tuşla sürükleme de gezdirir (çizim programlarındaki gibi). Yazı alanlarında ikisi de çalışmaz.
  const hover = useRef(false)
  const space = useRef(false)
  const [grab, setGrab] = useState(false)
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof Element && !!e.target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')
    const onKey = (e: KeyboardEvent) => {
      if (typing(e) || !(geo.current.full || hover.current)) return
      if (e.key === ' ' && target.current.z > 1) {
        e.preventDefault()
        if (!space.current) { space.current = true; setGrab(true) }
        return
      }
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || target.current.z <= 1) return
      const step = 80
      const d = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key]
      if (!d) return
      e.preventDefault()
      e.stopPropagation()
      goRef.current(panBy(target.current, d[0], d[1], geo.current.box, geo.current.fit), true)
    }
    const onUpKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || !space.current) return
      space.current = false
      setGrab(false)
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onUpKey)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onUpKey)
    }
  }, [])

  // Orta tuşla (ya da boşluk basılıyken sol tuşla) sürükleme gezdirir (cihazlar orta tuşu kullanmaz).
  const drag = useRef<{ x: number; y: number } | null>(null)
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const zoomed = target.current.z > 1
    if (!(e.button === 1 && (full || zoomed)) && !(e.button === 0 && space.current && zoomed)) return
    e.preventDefault()
    e.stopPropagation()
    drag.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    goRef.current(panBy(target.current, e.clientX - d.x, e.clientY - d.y, box, geo.current.fit), false)
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const onUp = () => { drag.current = null }

  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden rounded-lg bg-[var(--canvas-bg)]"
      style={{ overscrollBehavior: 'contain', cursor: grab ? 'grab' : undefined }}
      onPointerEnter={() => (hover.current = true)} onPointerLeave={() => (hover.current = false)}
      onPointerDownCapture={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      <div ref={content} style={{ position: 'absolute', left: 0, top: 0, width, height, transformOrigin: '0 0', willChange: 'transform' }}>
        {children}
      </div>
      {overlay}
      <div className="absolute bottom-3 right-3 flex items-center gap-2">
        {zoom > 100 && (
          <Navigator view={view} box={box} fit={{ w: width * s, h: height * s }} ratio={width / height} label={t('fit.navigator')}
            onGo={(v) => go(v, false)} />
        )}
        <div className="flex h-9 items-center overflow-hidden rounded-md bg-overlay text-sm text-overlay-ink shadow-lg ring-1 ring-[var(--overlay-ring)]">
          {zoom > 100 && (
            <>
              <button type="button" onClick={() => go(zoomAt(target.current, 1 / ZOOM_STEP, box.w / 2, box.h / 2, box, geo.current.fit), true)}
                aria-label={t('fit.zoomOut')} title={t('fit.zoomOut')} className="h-full px-2.5 hover:bg-overlay-hover">−</button>
              <button type="button" onClick={() => go(FIT, true)} aria-label={t('fit.zoomFit')} title={t('fit.zoomFit')}
                className="h-full px-1.5 tabular-nums hover:bg-overlay-hover">%{zoom}</button>
            </>
          )}
          <button type="button" onClick={() => go(zoomAt(target.current, ZOOM_STEP, box.w / 2, box.h / 2, box, geo.current.fit), true)}
            aria-label={t('fit.zoomIn')} title={t('fit.zoomIn')} className="h-full px-2.5 hover:bg-overlay-hover">+</button>
        </div>
        {controls}
        <FullscreenButton full={full} onToggle={toggle} />
      </div>
    </div>
  )
}

/**
 * Küçük harita (fare ve klavye için): cihazın tamamı ve ekranda görünen kısmı. Tıklamak ya da sürüklemek
 * o kısmı oraya taşır; odaktayken oklar da gezdirir.
 */
function Navigator({ view, box, fit, ratio, label, onGo }: {
  view: View; box: { w: number; h: number }; fit: { w: number; h: number }; ratio: number; label: string; onGo: (v: View) => void
}) {
  const W = 84
  const H = Math.max(24, Math.min(56, Math.round(W / ratio)))
  const r = viewportOf(view, box, fit)
  const held = useRef(false)
  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect()
    const fx = b.width ? (e.clientX - b.left) / b.width : 0.5
    const fy = b.height ? (e.clientY - b.top) / b.height : 0.5
    onGo(centreOn(view, Math.min(1, Math.max(0, fx)), Math.min(1, Math.max(0, fy)), box, fit))
  }
  return (
    <div role="slider" tabIndex={0} aria-label={label} title={label} data-navigator=""
      aria-valuetext={`${Math.round((r.x + r.w / 2) * 100)}%, ${Math.round((r.y + r.h / 2) * 100)}%`}
      className="relative cursor-pointer touch-none rounded-md bg-overlay shadow-lg ring-1 ring-[var(--overlay-ring)]"
      style={{ width: W, height: H }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        held.current = true
        e.currentTarget.setPointerCapture?.(e.pointerId)
        at(e)
      }}
      onPointerMove={(e) => held.current && at(e)}
      onPointerUp={() => (held.current = false)}
      onPointerCancel={() => (held.current = false)}
      onKeyDown={(e) => {
        const d = { ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80] }[e.key]
        if (!d) return
        e.preventDefault()
        e.stopPropagation()
        onGo(panBy(view, d[0], d[1], box, fit))
      }}>
      <div className="pointer-events-none absolute inset-1 rounded-sm ring-1 ring-white/25" />
      <div className="pointer-events-none absolute rounded-sm bg-white/25 ring-1 ring-white/80"
        style={{ left: 4 + r.x * (W - 8), top: 4 + r.y * (H - 8), width: Math.max(4, r.w * (W - 8)), height: Math.max(4, r.h * (H - 8)) }} />
    </div>
  )
}

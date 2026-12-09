import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FIT, panBy, zoomAt, ZOOM_MAX, type View } from './zoom'

/** Zoom per button press; wheel/pinch zoom is continuous. */
const ZOOM_STEP = 1.25

/** İçeriğin (w × h) kutuya (cw × ch) sığması için ölçek. */
export function fitScale(cw: number, ch: number, w: number, h: number): number {
  if (cw <= 0 || ch <= 0) return 0
  return Math.min(cw / w, ch / h)
}

/**
 * Sabit boyutta çizilen bir görüntüyü (ör. CL5 konsolu 2546 × 1300) bulunduğu alana sığdırır.
 * Sağ altta tam ekran düğmesi; tam ekranda da ekrana sığar. `overlay` ölçeklenmeden üstte durur
 * (ör. Rio'nun jak menüsü), tam ekranda da görünür.
 * Tam ekranda yakınlaştırma (Mert, 9 Aralık 2026): Ctrl + tekerlek ya da iki parmakla sıkıştırma imlecin
 * olduğu yere yakınlaşır; − / + / Sığdır düğmeleri; Kaydır açıkken ya da orta tuşla sürükleyince görüntü
 * kayar. Sade tekerlek cihazın knob'larına kalır.
 */
export function FitFrame({ width, height, children, overlay }: { width: number; height: number; children: ReactNode; overlay?: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [full, setFull] = useState(false)
  const [view, setView] = useState<View>(FIT)
  const [hand, setHand] = useState(false)
  const drag = useRef<{ x: number; y: number } | null>(null)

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

  useEffect(() => {
    const onChange = () => {
      setFull(document.fullscreenElement === ref.current)
      // Tam ekrandan çıkınca sığdırılmış görünüme döner.
      setView(FIT)
      setHand(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.()
    else void ref.current?.requestFullscreen?.()
  }

  const s = fitScale(box.w, box.h, width, height)
  const fit = { w: width * s, h: height * s }
  const latest = useRef({ box, fit, full })
  latest.current = { box, fit, full }

  // Ctrl + tekerlek / sıkıştırma: knob'lara gitmeden önce yakalanır (capture) ve sayfanın kendi zoom'u durdurulur.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      const { box, fit, full } = latest.current
      if (!full || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      e.stopPropagation()
      const r = el.getBoundingClientRect()
      setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top, box, fit))
    }
    el.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => el.removeEventListener('wheel', onWheel, { capture: true })
  }, [])

  const zoomBy = (f: number) => setView((v) => zoomAt(v, f, box.w / 2, box.h / 2, box, fit))
  const startPan = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const movePan = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    setView((v) => panBy(v, e.clientX - d.x, e.clientY - d.y, box, fit))
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const endPan = () => { drag.current = null }
  const v = full ? view : FIT
  const k = s * v.z
  const btn = 'grid h-9 min-w-9 place-items-center rounded-md px-2 disabled:opacity-40'
  const plain = `${btn} text-white hover:bg-white/15`
  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden rounded-lg bg-[#08090b]"
      // Orta tuşla sürükleme her zaman kaydırır (cihazlar orta tuşu kullanmaz).
      onPointerDownCapture={(e) => { if (full && e.button === 1) { e.preventDefault(); e.stopPropagation(); startPan(e) } }}
      onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}>
      <div
        style={{
          position: 'absolute',
          left: (box.w - width * k) / 2 + v.x,
          top: (box.h - height * k) / 2 + v.y,
          width,
          height,
          transform: `scale(${k})`,
          transformOrigin: '0 0',
        }}
      >
        {children}
      </div>
      {full && hand && (
        <div data-testid="pan-layer" className="absolute inset-0 cursor-grab active:cursor-grabbing"
          onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} />
      )}
      {overlay}
      {full && (
        <div role="group" aria-label={t('fit.zoom')} className="absolute bottom-3 right-14 flex items-center gap-0.5 rounded-md bg-[#16181b] p-0.5 text-sm text-white shadow-lg ring-1 ring-white/20">
          <button type="button" className={plain} aria-label={t('fit.zoomOut')} title={t('fit.zoomOut')} disabled={v.z <= 1} onClick={() => zoomBy(1 / ZOOM_STEP)}>−</button>
          <span className="w-12 text-center tabular-nums">%{Math.round(v.z * 100)}</span>
          <button type="button" className={plain} aria-label={t('fit.zoomIn')} title={t('fit.zoomIn')} disabled={v.z >= ZOOM_MAX} onClick={() => zoomBy(ZOOM_STEP)}>+</button>
          <button type="button" className={plain} onClick={() => setView(FIT)} disabled={v.z === 1}>{t('fit.zoomFit')}</button>
          <button type="button" className={hand ? `${btn} bg-white font-semibold text-[#16181b]` : plain} aria-pressed={hand} onClick={() => setHand(!hand)}>{t('fit.pan')}</button>
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-label={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
        title={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
        className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-md bg-[#16181b] text-white shadow-lg ring-1 ring-white/20 hover:bg-[#2a2d33]"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
        </svg>
      </button>
    </div>
  )
}

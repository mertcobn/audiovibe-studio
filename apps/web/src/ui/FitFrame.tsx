import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** İçeriğin (w × h) kutuya (cw × ch) sığması için ölçek. */
export function fitScale(cw: number, ch: number, w: number, h: number): number {
  if (cw <= 0 || ch <= 0) return 0
  return Math.min(cw / w, ch / h)
}

/**
 * Sabit boyutta çizilen bir görüntüyü (ör. CL5 konsolu 2546 × 1300) bulunduğu alana sığdırır.
 * Sağ altta tam ekran düğmesi; tam ekranda da ekrana sığar. `overlay` ölçeklenmeden üstte durur
 * (ör. Rio'nun jak menüsü), tam ekranda da görünür.
 */
export function FitFrame({ width, height, children, overlay }: { width: number; height: number; children: ReactNode; overlay?: ReactNode }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [full, setFull] = useState(false)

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
    const onChange = () => setFull(document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.()
    else void ref.current?.requestFullscreen?.()
  }

  const s = fitScale(box.w, box.h, width, height)
  return (
    <div ref={ref} className="relative h-full w-full overflow-hidden rounded-lg bg-[#08090b]">
      <div
        style={{
          position: 'absolute',
          left: (box.w - width * s) / 2,
          top: (box.h - height * s) / 2,
          width,
          height,
          transform: `scale(${s})`,
          transformOrigin: '0 0',
        }}
      >
        {children}
      </div>
      {overlay}
      <button
        type="button"
        onClick={toggle}
        aria-label={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
        title={full ? t('fit.exitFullscreen') : t('fit.fullscreen')}
        className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-md bg-black/55 text-white ring-1 ring-white/20 hover:bg-black/75"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          {full ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
        </svg>
      </button>
    </div>
  )
}

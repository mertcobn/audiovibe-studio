// Zoom and pan of a fitted view (FitFrame in fullscreen). `z` multiplies the fitted scale; x/y move the
// centred content in screen pixels.

export interface View {
  z: number
  x: number
  y: number
}
type Size = { w: number; h: number }

export const FIT: View = { z: 1, x: 0, y: 0 }
export const ZOOM_MAX = 4

const limit = (v: number, max: number) => Math.max(-max, Math.min(max, v))

/** Zoom between fitted and ×4; the content cannot be moved off the screen. */
export function clampView(v: View, box: Size, fit: Size): View {
  const z = Math.max(1, Math.min(ZOOM_MAX, v.z))
  const x = limit(v.x, Math.max(0, (fit.w * z - box.w) / 2))
  const y = limit(v.y, Math.max(0, (fit.h * z - box.h) / 2))
  return { z, x: x || 0, y: y || 0 }
}

/** Zoom by `factor` keeping the point (px, py) of the box where it is. */
export function zoomAt(v: View, factor: number, px: number, py: number, box: Size, fit: Size): View {
  const z = Math.max(1, Math.min(ZOOM_MAX, v.z * factor))
  const k = z / v.z
  const keep = (p: number, size: number, boxSize: number, off: number) => {
    const left = (boxSize - size * v.z) / 2 + off
    const left2 = p - (p - left) * k
    return left2 - (boxSize - size * z) / 2
  }
  return clampView({ z, x: keep(px, fit.w, box.w, v.x), y: keep(py, fit.h, box.h, v.y) }, box, fit)
}

export function panBy(v: View, dx: number, dy: number, box: Size, fit: Size): View {
  return clampView({ ...v, x: v.x + dx, y: v.y + dy }, box, fit)
}

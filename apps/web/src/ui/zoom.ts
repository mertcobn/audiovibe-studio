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

/** One animation frame toward `target` (share `k` of the way); snaps when close. */
export function approach(v: View, target: View, k: number): View {
  const near = Math.abs(target.z - v.z) < 0.001 && Math.abs(target.x - v.x) < 0.5 && Math.abs(target.y - v.y) < 0.5
  if (near) return target
  return { z: v.z + (target.z - v.z) * k, x: v.x + (target.x - v.x) * k, y: v.y + (target.y - v.y) * k }
}

/** CSS transform of content (w × h, fitted scale s) in the box: centred, zoomed by v.z, moved by v.x / v.y. */
export function transformOf(v: View, s: number, box: { w: number; h: number }, w: number, h: number): string {
  const k = s * v.z
  return `translate(${(box.w - w * k) / 2 + v.x}px, ${(box.h - h * k) / 2 + v.y}px) scale(${k})`
}

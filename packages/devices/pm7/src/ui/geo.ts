// The view of the front photo: the operator sits at the middle, so every line that runs away from them leans.
// All of it is one scale of x about the centre line, by height (measured on the four silver trims and the 38
// lane lines, ±0.5 px): the screens' face tilts one way, the fader deck the other, with the bend at y 750.
// `u` is an x at the reference height (scale 1), `X(u, y)` where it is drawn, `U(x, y)` the way back.

export const CX = 1812.5

const SCALE: [number, number][] = [
  [100, 1.0044], [150, 1.0043], [200, 1.0026], [740, 0.9846], [765, 0.9846], [900, 0.9893], [1100, 0.9963], [1200, 1], [1300, 1.0035], [1580, 1.0133],
]

function segment(y: number) {
  let i = 1
  while (i < SCALE.length - 1 && y > SCALE[i][0]) i++
  const [y0, k0] = SCALE[i - 1]
  const [y1, k1] = SCALE[i]
  const slope = (k1 - k0) / (y1 - y0)
  return { k: k0 + (y - y0) * slope, slope }
}

export const X = (u: number, y: number) => CX + (u - CX) * segment(y).k
export const U = (x: number, y: number) => CX + (x - CX) / segment(y).k

const r = (n: number) => Math.round(n * 100) / 100

/** Transform that puts a flat drawing at (x, y) of the canvas, leaning as the panel does there. */
export function at(x: number, y: number): string {
  const { k, slope } = segment(y)
  return `matrix(1 0 ${Math.round(((x - CX) / k) * slope * 1e5) / 1e5} 1 ${r(x)} ${r(y)})`
}

/** The heights between y0 and y1 where the scale bends. */
const bends = (y0: number, y1: number) => SCALE.map(([y]) => y).filter((y) => y > Math.min(y0, y1) + 1 && y < Math.max(y0, y1) - 1)

/** A line along the panel at `u`, from y0 to y1 (without the leading M). */
export function run(u: number, y0: number, y1: number): string {
  const ys = bends(y0, y1)
  if (y1 < y0) ys.reverse()
  return [y0, ...ys, y1].map((y) => `${r(X(u, y))} ${r(y)}`).join('L')
}

/** A band of the panel between u0 and u1, y0 and y1. */
export const band = (u0: number, u1: number, y0: number, y1: number) => `M${run(u0, y0, y1)}L${run(u1, y1, y0)}Z`

/** A closed or open outline through canvas points, its corners rounded by `rad`. */
export function outline(points: [number, number][], rad = 0, close = true): string {
  const n = points.length
  let d = ''
  points.forEach(([x, y], i) => {
    if (!rad || (!close && (i === 0 || i === n - 1))) {
      d += `${d ? 'L' : 'M'}${r(x)} ${r(y)}`
      return
    }
    const [px, py] = points[(i + n - 1) % n]
    const [qx, qy] = points[(i + 1) % n]
    const a = Math.hypot(px - x, py - y)
    const b = Math.hypot(qx - x, qy - y)
    const ra = Math.min(rad, a / 2)
    const rb = Math.min(rad, b / 2)
    d += `${d ? 'L' : 'M'}${r(x + ((px - x) / a) * ra)} ${r(y + ((py - y) / a) * ra)}Q${r(x)} ${r(y)} ${r(x + ((qx - x) / b) * rb)} ${r(y + ((qy - y) / b) * rb)}`
  })
  return close ? `${d}Z` : d
}

/** A frame on the panel from its corners' u and y. */
export const frame = (u0: number, u1: number, y0: number, y1: number, rad = 5) =>
  outline([[X(u0, y0), y0], [X(u1, y0), y0], [X(u1, y1), y1], [X(u0, y1), y1]], rad)

/** Centre u of the 38 strips: 12 in each bay, then A and B. */
const PITCH = 57.72
const bay = (first: number) => Array.from({ length: 12 }, (_, i) => first + i * PITCH)
export const BAYS = [bay(203.4), bay(1172.9), bay(2461.2)] as const
export const MASTERS = [3353, 3412]
export const HALF = PITCH / 2

/** Fader scale: value → y of its mark (every strip alike). */
export const MARKS: [number, number, string][] = [
  [10, 1245, '10'], [5, 1269.5, '5'], [0, 1294, '0'], [-5, 1318, '5'], [-10, 1341.5, '10'], [-20, 1364.5, '20'],
  [-30, 1388, '30'], [-40, 1411.5, '40'], [-50, 1422.5, '50'], [-60, 1434, '60'], [-138, 1444, '∞'],
]
export const FADER_TOP = MARKS[0][1]
export const FADER_BOTTOM = MARKS[MARKS.length - 1][1]

export function faderY(db: number): number {
  if (db >= 10) return FADER_TOP
  for (let i = 1; i < MARKS.length; i++) {
    const [d1, y1] = MARKS[i]
    const [d0, y0] = MARKS[i - 1]
    if (db >= d1) return y1 + ((db - d1) / (d0 - d1)) * (y0 - y1)
  }
  return FADER_BOTTOM
}

/** 0…1 along the fader's travel, also what the LED rings show for a level. */
export const levelPos = (db: number) => (FADER_BOTTOM - faderY(db)) / (FADER_BOTTOM - FADER_TOP)

/** Where a level's knob on the screens points, 0…1: 0 dB stands level at three o'clock (OM p.208, 212). */
export const dialPos = (db: number) => {
  const [p, zero] = [levelPos(db), levelPos(0)]
  return p <= zero ? (p / zero) * 0.8 : 0.8 + ((p - zero) / (1 - zero)) * 0.2
}

/** Fader value at height y, in the 0.05 dB steps the displays write. */
export function faderDb(y: number): number {
  if (y <= FADER_TOP) return MARKS[0][0]
  if (y >= FADER_BOTTOM - 0.5) return MARKS[MARKS.length - 1][0]
  const i = MARKS.findIndex(([, m]) => y <= m)
  const [d1, y1] = MARKS[i]
  const [d0, y0] = MARKS[i - 1]
  return Math.round((d1 + ((y1 - y) / (y1 - y0)) * (d0 - d1)) * 20) / 20
}

/** The console's 1027 × 768 screen on bay C: canvas place of its pixels, and the size letters and knobs take there. */
const [LEFT, RIGHT, TOP, BOTTOM] = [U(1141, 209.5), U(1839, 209.5), 209.5, 673]
const sy = (y: number) => TOP + (y * (BOTTOM - TOP)) / 768
export const SCREEN = {
  sy, sx: (x: number, y: number) => X(LEFT + (x * (RIGHT - LEFT)) / 1027, sy(y)), k: 0.63,
  /** The pixel at a place of the canvas. */
  back: (x: number, y: number) => [Math.round(((U(x, y) - LEFT) * 1027) / (RIGHT - LEFT)), Math.round(((y - TOP) * 768) / (BOTTOM - TOP))],
}

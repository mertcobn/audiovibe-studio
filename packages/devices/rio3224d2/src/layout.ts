// Where everything sits on the Rio3224-D2 panels. Pure data, no React.
//
// Size: 480 × 220 mm, 5U (Owner's Manual p.33, Dimensions; no feet on the front view). Canvas
// 2400 × 1100 px = 5 px/mm. Positions were measured on the front panel drawing of the Owner's Manual
// (p.9, rendered at 300 dpi and shown 2000 px wide: rack ears x 15…1655, panel y 50…800) and checked
// against Yamaha's product photos. They are written here in those drawing pixels and mapped onto the
// canvas with fx / fy / fs.

export const CANVAS = { width: 2400, height: 1100 } as const

const SX = 2400 / 1640
const SY = 1100 / 750
const r1 = (v: number) => Math.round(v * 10) / 10
export const fx = (dx: number) => r1((dx - 15) * SX)
export const fy = (dy: number) => r1((dy - 50) * SY)
export const fs = (len: number) => r1(len * ((SX + SY) / 2))

export type JackKind = 'in' | 'out' | 'aes'

export interface JackPlace {
  ids: string[]
  kind: JackKind
  print: string
  x: number
  y: number
  r: number
}

export const XLR_R = fs(36.5)

export const INPUT_CELLS = Array.from({ length: 32 }, (_, n) => ({ n: n + 1, cx: 200 + 80 * (n % 8), dy: 159 * Math.floor(n / 8) }))
export const OUTPUT_CELLS = Array.from({ length: 16 }, (_, n) => ({ n: n + 1, cx: 877 + 86 * (n % 8), dy: 159 * Math.floor(n / 8) }))
export const AES_CELLS = Array.from({ length: 4 }, (_, n) => ({ n: n + 1, cx: 877 + 86 * n, print: `${2 * n + 1}/${2 * n + 2}` }))

export const FRONT_JACKS: JackPlace[] = [
  ...INPUT_CELLS.map((c) => ({ ids: [`IN${c.n}`], kind: 'in' as const, print: String(c.n), x: fx(c.cx), y: fy(230 + c.dy), r: XLR_R })),
  ...OUTPUT_CELLS.map((c) => ({ ids: [`OUT${c.n}`], kind: 'out' as const, print: String(c.n), x: fx(c.cx), y: fy(548 + c.dy), r: XLR_R })),
  ...AES_CELLS.map((c) => ({
    ids: [`OUT${16 + 2 * c.n - 1}`, `OUT${16 + 2 * c.n}`],
    kind: 'aes' as const,
    print: c.print,
    x: fx(c.cx),
    y: fy(385),
    r: XLR_R,
  })),
]

const byId = new Map(FRONT_JACKS.flatMap((j) => j.ids.map((id) => [id, j] as const)))

export function jackPlace(id: string): JackPlace | undefined {
  return byId.get(id)
}

export function jackName(id: string): string {
  const j = byId.get(id)
  if (!j) return id
  if (j.kind === 'in') return `INPUT ${j.print}`
  if (j.kind === 'out') return `OUTPUT ${j.print}`
  return `AES/EBU ${j.ids.map((i) => i.slice(3)).join('-')}`
}

/** SIG lights at –40 dBFS, PEAK at –3 dBFS (Owner's Manual p.9). */
export { PEAK_DBFS, SIG_DBFS } from '@audiovibe/device-kit'

/** The organic EL display window (drawing px). */
export const DISPLAY = { x1: 845, y1: 115, x2: 1418, y2: 168 } as const

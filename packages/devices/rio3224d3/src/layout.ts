// Where everything sits on the Rio3224-D3 front panel. Pure data, no React.
//
// Size: 480 × 220 mm, 5U (Reference Manual p.39, p.42). Canvas 2400 × 1100 px = 5 px/mm.
// Positions were measured on the front panel drawing of the Reference Manual (p.9, rendered at
// 400 dpi: rack ears x 6…1925, panel y 12…893) and checked against Yamaha's product photos. They are
// written here in those drawing pixels and mapped onto the canvas with fx / fy / fs.

export const CANVAS = { width: 2400, height: 1100 } as const

const SX = 2400 / 1919
const SY = 1100 / 881
const r1 = (v: number) => Math.round(v * 10) / 10
export const fx = (dx: number) => r1((dx - 6) * SX)
export const fy = (dy: number) => r1((dy - 12) * SY)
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

export const XLR_R = fs(44.5)

/** INPUT 1-32: 8 columns 93.85 px apart, 4 rows 188.2 px apart; XLR centre of row 1 at y 220.5. */
export const INPUT_CELLS = Array.from({ length: 32 }, (_, n) => ({
  n: n + 1,
  cx: 221.5 + 93.85 * (n % 8),
  dy: 188.2 * Math.floor(n / 8),
}))
/** OUTPUT +4dBu 1-16: 8 columns 93.7 px apart, 2 rows 188 px apart; XLR centre of row 1 at y 597. */
export const OUTPUT_CELLS = Array.from({ length: 16 }, (_, n) => ({
  n: n + 1,
  cx: 1048.5 + 93.7 * (n % 8),
  dy: 188 * Math.floor(n / 8),
}))
/** AES/EBU OUT 1/2…7/8, XLR centres at y 407. */
export const AES_CELLS = Array.from({ length: 4 }, (_, n) => ({ n: n + 1, cx: 1047 + 94 * n, print: `${2 * n + 1}/${2 * n + 2}` }))

export const FRONT_JACKS: JackPlace[] = [
  ...INPUT_CELLS.map((c) => ({ ids: [`IN${c.n}`], kind: 'in' as const, print: String(c.n), x: fx(c.cx), y: fy(220.5 + c.dy), r: XLR_R })),
  ...OUTPUT_CELLS.map((c) => ({ ids: [`OUT${c.n}`], kind: 'out' as const, print: String(c.n), x: fx(c.cx), y: fy(597 + c.dy), r: XLR_R })),
  ...AES_CELLS.map((c) => ({
    ids: [`OUT${16 + 2 * c.n - 1}`, `OUT${16 + 2 * c.n}`],
    kind: 'aes' as const,
    print: c.print,
    x: fx(c.cx),
    y: fy(407),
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

/** SIG lights at –40 dBFS, PEAK at –3 dBFS (Reference Manual p.9). */
export { PEAK_DBFS, SIG_DBFS } from '@audiovibe/device-kit'

/** The LCD window and the colour bar indicator under it (drawing px). */
export const LCD = { x1: 1353, y1: 108, x2: 1438, y2: 170 } as const
export const COLOR_BAR = { x1: 1362, y1: 185, x2: 1429, y2: 196 } as const

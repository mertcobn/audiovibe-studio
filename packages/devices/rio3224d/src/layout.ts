// Where everything sits on the Rio3224-D panels. Pure data, no React.
//
// Size: 480 × 220 mm, 5U, 19-inch rack (TODO(verify) against Yamaha's dimension page; the 480 : 220
// ratio matches the reference photo within 1 %). Canvas 2400 px wide → 5 px/mm, panel 1100 px high.
// The rubber feet hang below the panel, so the canvas is a little taller than the panel.
//
// Positions were measured on the front reference photo (2000 px wide: rack ears at x 125…1875,
// panel at y 120…932) and are written here in photo pixels, then mapped onto the canvas.

export const CANVAS = { width: 2400, height: 1172, panelHeight: 1100 } as const

const SX = 2400 / 1750
const SY = 1100 / 812
/** Photo x → canvas x. */
export const fx = (ix: number) => Math.round((ix - 125) * SX * 10) / 10
/** Photo y → canvas y. */
export const fy = (iy: number) => Math.round((iy - 120) * SY * 10) / 10
/** Photo length → canvas length. */
export const fs = (len: number) => Math.round(len * ((SX + SY) / 2) * 10) / 10

export type JackKind = 'in' | 'out' | 'aes'

export interface JackPlace {
  /** Catalog jack ids carried by this connector (an AES/EBU XLR carries two channels). */
  ids: string[]
  kind: JackKind
  /** Number printed above the connector: '5', '12', '1/2'. */
  print: string
  x: number
  y: number
  /** Radius of the connector's round body. */
  r: number
}

export const XLR_R = fs(38)

const IN_COL = (i: number) => 318 + 86 * i
const IN_ROW = (j: number) => 170 * j
const OUT_COL = (i: number) => 1044 + 91.7 * i
const OUT_ROW = (j: number) => 170 * j
const AES_COL = (i: number) => 1044 + 92 * i

export const INPUT_CELLS = Array.from({ length: 32 }, (_, n) => ({ n: n + 1, cx: IN_COL(n % 8), dy: IN_ROW(Math.floor(n / 8)) }))
export const OUTPUT_CELLS = Array.from({ length: 16 }, (_, n) => ({ n: n + 1, cx: OUT_COL(n % 8), dy: OUT_ROW(Math.floor(n / 8)) }))
export const AES_CELLS = Array.from({ length: 4 }, (_, n) => ({ n: n + 1, cx: AES_COL(n), print: `${2 * n + 1}/${2 * n + 2}` }))

export const FRONT_JACKS: JackPlace[] = [
  ...INPUT_CELLS.map((c) => ({ ids: [`IN${c.n}`], kind: 'in' as const, print: String(c.n), x: fx(c.cx), y: fy(297 + c.dy), r: XLR_R })),
  ...OUTPUT_CELLS.map((c) => ({ ids: [`OUT${c.n}`], kind: 'out' as const, print: String(c.n), x: fx(c.cx), y: fy(642 + c.dy), r: XLR_R })),
  ...AES_CELLS.map((c) => ({
    ids: [`OUT${16 + 2 * c.n - 1}`, `OUT${16 + 2 * c.n}`],
    kind: 'aes' as const,
    print: c.print,
    x: fx(c.cx),
    y: fy(470),
    r: XLR_R,
  })),
]

const byId = new Map(FRONT_JACKS.flatMap((j) => j.ids.map((id) => [id, j] as const)))

export function jackPlace(id: string): JackPlace | undefined {
  return byId.get(id)
}

/** The jack's name as the panel prints it: 'INPUT 5', 'OUTPUT 12', 'AES/EBU 17-18'. */
export function jackName(id: string): string {
  const j = byId.get(id)
  if (!j) return id
  if (j.kind === 'in') return `INPUT ${j.print}`
  if (j.kind === 'out') return `OUTPUT ${j.print}`
  return `AES/EBU ${j.ids.map((i) => i.slice(3)).join('-')}`
}

// LED thresholds: the same on every Rio (@audiovibe/device-kit).
export { PEAK_DBFS } from '@audiovibe/device-kit'
/** [SIG] lights green at −34 dBFS on this model (Rio3224-D owner's manual, front panel [SIG]); D2/D3 use −40. */
export const SIG_DBFS = -34

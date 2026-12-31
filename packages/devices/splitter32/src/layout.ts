// Where everything sits on the Analog splitter 32. Pure data, no React.
//
// A made-up passive 32-channel 1:2 splitter (no brand: Mert, 31 December 2026): 4U, 19-inch rack, 483 ×
// 177 mm. Front: 32 inputs (XLR female) and their direct outputs A (XLR male, wired straight through).
// Rear: the transformer-isolated outputs B (XLR male), each with its GND LIFT switch.
// 1 mm = 2400 / 483 px: canvas 2400 × 880. Connectors are true to size: a 26 × 31 mm flange, 16 in a row.

export const CANVAS = { width: 2400, height: 880 } as const
export const COLS = 16
/** Round body of a connector, and half the width and height of its flange. */
export const XLR_R = 56
export const FLANGE = { w: 65, h: 77 } as const

/** Centre x of column 0…15. */
export const colX = (c: number) => 195 + c * 134
/** The rows of connectors, top to bottom (front: IN 1-16, IN 17-32, A 1-16, A 17-32; rear: B 1-16, B 17-32). */
export const FRONT_ROWS = [
  { prefix: 'IN', from: 1, y: 176 },
  { prefix: 'IN', from: 17, y: 364 },
  { prefix: 'A', from: 1, y: 588 },
  { prefix: 'A', from: 17, y: 776 },
] as const
export const REAR_ROWS = [
  { prefix: 'B', from: 1, y: 258 },
  { prefix: 'B', from: 17, y: 596 },
] as const
/** Middle of the channel number's label, over its connector. */
export const LABEL_UP = 93
/** Middle of the GND LIFT switch, under its connector. */
export const LIFT_DOWN = 126

export interface JackPlace {
  id: string
  /** Number printed above it. */
  print: string
  x: number
  y: number
  r: number
  female: boolean
}

function places(rows: readonly { prefix: string; from: number; y: number }[]): JackPlace[] {
  return rows.flatMap((row) =>
    Array.from({ length: COLS }, (_, c) => {
      const n = row.from + c
      return { id: `${row.prefix}${n}`, print: String(n), x: colX(c), y: row.y, r: XLR_R, female: row.prefix === 'IN' }
    }),
  )
}

export const FRONT_JACKS: JackPlace[] = places(FRONT_ROWS)
// The rear panel is seen from behind: column 1 is on the right.
export const REAR_JACKS: JackPlace[] = places(REAR_ROWS).map((j) => ({ ...j, x: CANVAS.width - j.x }))

/** A jack's name as printed: 'INPUT 5', 'A OUT 12', 'B OUT 3'. */
export function jackName(id: string): string {
  const m = /^(IN|A|B)(\d+)$/.exec(id)
  if (!m) return id.replace(/(\D)(\d)/, '$1 $2')
  return m[1] === 'IN' ? `INPUT ${m[2]}` : `${m[1]} OUT ${m[2]}`
}

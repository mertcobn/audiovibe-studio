// Where everything sits on the Analog splitter 32. Pure data, no React.
//
// A generic passive 32-channel 1:2 splitter (no brand, Mert gave no model): 4U, 19-inch rack, 483 ×
// 177 mm. Front: 32 inputs (XLR female) and their direct outputs A (XLR male, wired straight through).
// Rear: the transformer-isolated outputs B (XLR male), each with its GND LIFT switch.
// 1 mm = 2400 / 483 px: canvas 2400 × 880.

export const CANVAS = { width: 2400, height: 880 } as const
export const EAR_W = 150
export const COLS = 16
export const XLR_R = 40

/** Centre x of column 0…15. */
export const colX = (c: number) => 270 + c * 124
/** The rows of connectors, top to bottom (front: IN 1-16, IN 17-32, A 1-16, A 17-32; rear: B 1-16, B 17-32). */
export const FRONT_ROWS = [
  { prefix: 'IN', from: 1, y: 230 },
  { prefix: 'IN', from: 17, y: 380 },
  { prefix: 'A', from: 1, y: 600 },
  { prefix: 'A', from: 17, y: 750 },
] as const
export const REAR_ROWS = [
  { prefix: 'B', from: 1, y: 330 },
  { prefix: 'B', from: 17, y: 640 },
] as const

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

// The PM7's (CSD-R7) drawings and jacks (RIVAGE PM OM p.7, p.73-75). Both canvases are in the pixels of
// Yamaha's photos (project files pm7/, 4000 × 4000): the top at box x 188…3813, y 1088…2913, the rear at
// x 188…3813, y 1511…2489. Below the photo the top goes on with the front edge down to its feet (FrontEdge.tsx). A photo point (px, py) is (px - ORIGIN.x, py - ORIGIN.y) here. The console is
// 1549 mm wide (data sheet p.3): 2.34 px/mm, between the DM7's drawing (2.1) and the CL5's (2.57).

export const PM7_CANVAS = { width: 3625, height: 2046 } as const
export const PM7_REAR_CANVAS = { width: 3625, height: 978 } as const
export const PM7_ORIGIN = { x: 188, y: 1088 } as const
export const PM7_REAR_ORIGIN = { x: 188, y: 1511 } as const

export interface Pm7Jack {
  id: string
  label: string
  direction: 'in' | 'out'
  kind: 'analog' | 'aes'
  /** Centre of the XLR on the rear canvas. */
  x: number
  y: number
}

// Rear photo: eight XLR columns, 1 on the right … 8 on the left; rows OMNI IN, OMNI OUT, AES/EBU. In the
// AES row the pairs run 1/2 … 7/8 right to left, IN right of its OUT.
const colX = (k: number) => 840 - PM7_REAR_ORIGIN.x - (k - 1) * 55.1
const ROW = { in: 2105, out: 2202, aes: 2298 } as const
const rowY = (r: keyof typeof ROW) => ROW[r] - PM7_REAR_ORIGIN.y
const run = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i + 1))
const pair = (k: number) => [2 * k - 1, 2 * k] as const

/**
 * Every rear-panel audio jack that takes a cable. The networks (TWINLANe to the RPio622, Dante to the Rios)
 * are not cabled in the panel; LAMP, MIDI, GPI, USB, WORD CLOCK, TC IN, Ethernet are drawn but take none.
 */
export const PM7_JACKS: Pm7Jack[] = [
  ...run(8, (k): Pm7Jack => ({ id: `IN${k}`, label: `OMNI IN ${k}`, direction: 'in', kind: 'analog', x: colX(k), y: rowY('in') })),
  ...run(8, (k): Pm7Jack => ({ id: `OUT${k}`, label: `OMNI OUT ${k}`, direction: 'out', kind: 'analog', x: colX(k), y: rowY('out') })),
  ...run(4, (k): Pm7Jack => ({ id: `AESIN${pair(k).join('')}`, label: `AES/EBU IN ${pair(k).join('/')}`, direction: 'in', kind: 'aes', x: colX(2 * k - 1), y: rowY('aes') })),
  ...run(4, (k): Pm7Jack => ({ id: `AESOUT${pair(k).join('')}`, label: `AES/EBU OUT ${pair(k).join('/')}`, direction: 'out', kind: 'aes', x: colX(2 * k), y: rowY('aes') })),
]

/** Output jacks in the mixer's tap order. */
export const OUTPUT_JACKS = PM7_JACKS.filter((j) => j.direction === 'out').map((j) => j.id)

const names = new Map(PM7_JACKS.map((j) => [j.id, j.label]))

export function jackName(id: string): string {
  return names.get(id) ?? id
}

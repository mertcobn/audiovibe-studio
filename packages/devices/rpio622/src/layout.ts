// The RPio622's drawings and jacks. Canvases are in the pixels of Yamaha's photos (project files RPio622/):
// front 4096 × 3864, box x 186…3910, y 175…3689; rear 4096 × 4096, box x 311…3766, y 300…3900. The unit is
// 480 × 455 mm (OM p.20). The cards are the photo's: RY 1-4 = RY16-ML-SILK, RY 5 = RY16-DA, RY 6 = RY16-AE,
// MY 1-2 empty, HY 1 = HY256-TL (TWINLANe), HY 2 = HY144-D (Dante).

export const RPIO622_CANVAS = { width: 3724, height: 3514 } as const
export const RPIO622_REAR_CANVAS = { width: 3455, height: 3600 } as const
export const RPIO622_ORIGIN = { x: 186, y: 175 } as const
export const RPIO622_REAR_ORIGIN = { x: 311, y: 300 } as const

/** Mic/line cards (RY 1-4) and inputs per card. */
export const INPUT_CARDS = 4
export const PER_CARD = 16
export const INPUTS = INPUT_CARDS * PER_CARD

/** The cards from RY 1 to RY 6, as the drawing takes them. */
export const CARDS = ['input', 'input', 'input', 'input', 'output', 'aes'] as const
export const JACKS_PER_CARD = 16
const CARD_X = [916, 1238, 1555.4, 1873, 2193.5, 2511.6]
/** Left edge of a card's printing (0-5) and the line over its connector `i` (0-15). */
export const cardX = (card: number): number => CARD_X[card]
export const rowY = (i: number): number => 256 + i * 182.4

export interface Rpio622Jack {
  id: string
  label: string
  direction: 'in' | 'out'
  kind: 'analog' | 'aes'
}

const run = <T>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i + 1))
const pair = (k: number) => [2 * k - 1, 2 * k] as const

export const RPIO622_JACKS: Rpio622Jack[] = [
  ...run(INPUTS, (k): Rpio622Jack => ({
    id: `IN${k}`, label: `RY${Math.ceil(k / PER_CARD)} INPUT ${((k - 1) % PER_CARD) + 1}`, direction: 'in', kind: 'analog',
  })),
  ...run(PER_CARD, (k): Rpio622Jack => ({ id: `OUT${k}`, label: `RY5 OUTPUT ${k}`, direction: 'out', kind: 'analog' })),
  // sixteen XLR on RY 6, IN and OUT in turn, two channels each
  ...run(8, (k): Rpio622Jack => ({ id: `AESIN${pair(k).join('')}`, label: `RY6 AES/EBU IN ${pair(k).join('-')}`, direction: 'in', kind: 'aes' })),
  ...run(8, (k): Rpio622Jack => ({ id: `AESOUT${pair(k).join('')}`, label: `RY6 AES/EBU OUT ${pair(k).join('-')}`, direction: 'out', kind: 'aes' })),
]

const names = new Map(RPIO622_JACKS.map((j) => [j.id, j.label]))

export function jackName(id: string): string {
  return names.get(id) ?? id
}

/** The centre of a connector on the front: IN 1-64 on cards 1-4, OUT on card 5, AES/EBU IN and OUT in turn on card 6. */
export function jackPlace(id: string): { x: number; y: number } {
  const m = /^(IN|OUT|AESIN|AESOUT)(\d+)$/.exec(id)
  const at = (card: number, i: number) => ({ x: cardX(card) + 125.6, y: rowY(i) + 82.8 })
  if (!m) return at(0, 0)
  if (m[1] === 'IN') { const n = Number(m[2]) - 1; return at(Math.floor(n / PER_CARD), n % PER_CARD) }
  if (m[1] === 'OUT') return at(4, Number(m[2]) - 1)
  const k = RPIO622_JACKS.filter((j) => j.id.startsWith(m[1])).findIndex((j) => j.id === id)
  return at(5, 2 * k + (m[1] === 'AESOUT' ? 1 : 0))
}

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

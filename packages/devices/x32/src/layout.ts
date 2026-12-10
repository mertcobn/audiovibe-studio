// The X32's drawings and jacks (photos: top, rear; UM p17-18 "Rear Panel Connections"). The top is drawn
// in the coordinates of the top-front photo (2000 px wide), so it looks as the photo does. Jack ids are
// the catalog's.

export const X32_CANVAS = { width: 2000, height: 1010 } as const
export const X32_REAR_CANVAS = { width: 2250, height: 560 } as const

export interface X32Jack {
  id: string
  label: string
  direction: 'in' | 'out'
}

const run = (n: number, f: (k: number) => X32Jack) => Array.from({ length: n }, (_, i) => f(i + 1))

/** Every rear-panel audio jack that takes a cable. */
export const X32_JACKS: X32Jack[] = [
  ...run(32, (k) => ({ id: `IN${k}`, label: `IN ${k}`, direction: 'in' })),
  ...run(6, (k) => ({ id: `AUXIN${k}`, label: `AUX IN ${k}`, direction: 'in' })),
  ...run(16, (k) => ({ id: `OUT${k}`, label: `OUT ${k}`, direction: 'out' })),
  ...run(6, (k) => ({ id: `AUXOUT${k}`, label: `AUX OUT ${k}`, direction: 'out' })),
  { id: 'MONL', label: 'MONITOR L', direction: 'out' },
  { id: 'MONR', label: 'MONITOR R', direction: 'out' },
]

/** Output jacks in the mixer's tap order (x32Worklet outputs). */
export const OUTPUT_JACKS = X32_JACKS.filter((j) => j.direction === 'out').map((j) => j.id)

const names = new Map(X32_JACKS.map((j) => [j.id, j.label]))

export function jackName(id: string): string {
  return names.get(id) ?? id
}

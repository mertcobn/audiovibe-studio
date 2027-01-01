// The DM7's drawings and jacks (OM p12-14). The top is the operator's view, the front photo at half
// scale (ekipman/yamaha-dm7/foto-on.jpg 4000 px: product box x 333…3669, y 951…3051), the rear in the
// rear photo's (foto-arka.jpg 2000 px: x 166…1833, y 657…1342). Jack ids are the catalog's.

export const DM7_CANVAS = { width: 1668, height: 1050 } as const
/** The DM7 Control by itself: front (ui/ctl/Body.tsx) and rear. */
export const CTL_CANVAS = { width: 412, height: 1080 } as const
export const CTL_REAR_CANVAS = { width: 626, height: 1080 } as const
/** With a DM7 Control bolted to its right side. */
export const DM7_SIDECAR_WIDTH = 2086
export const DM7_REAR_CANVAS = { width: 1668, height: 686 } as const

export interface Dm7Jack {
  id: string
  label: string
  direction: 'in' | 'out'
  kind: 'analog' | 'aes'
}

const run = (n: number, f: (k: number) => Dm7Jack) => Array.from({ length: n }, (_, i) => f(i + 1))

/**
 * Every rear-panel audio jack that takes a cable. Dante PRIMARY/SECONDARY is the network to the Rio
 * (no cable in the panel); TC IN, WORD CLOCK, GPI, USB and Ethernet are drawn but take none.
 */
export const DM7_JACKS: Dm7Jack[] = [
  ...run(32, (k) => ({ id: `IN${k}`, label: `INPUT ${k}`, direction: 'in', kind: 'analog' })),
  ...run(16, (k) => ({ id: `OUT${k}`, label: `OMNI OUT ${k}`, direction: 'out', kind: 'analog' })),
  // Two XLR each way, two channels per connector (printed 1/2 and 3/4).
  { id: 'AESIN12', label: 'AES/EBU IN 1/2', direction: 'in', kind: 'aes' },
  { id: 'AESIN34', label: 'AES/EBU IN 3/4', direction: 'in', kind: 'aes' },
  { id: 'AESOUT12', label: 'AES/EBU OUT 1/2', direction: 'out', kind: 'aes' },
  { id: 'AESOUT34', label: 'AES/EBU OUT 3/4', direction: 'out', kind: 'aes' },
]

/** Output jacks in the mixer's tap order. */
export const OUTPUT_JACKS = DM7_JACKS.filter((j) => j.direction === 'out').map((j) => j.id)

const names = new Map(DM7_JACKS.map((j) => [j.id, j.label]))

export function jackName(id: string): string {
  return names.get(id) ?? id
}

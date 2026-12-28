// ST mode and LCR mode (Reference Manual, ST Mode and LCR Mode p.330; To Stereo screen p.264): in LCR mode a channel feeds
// STEREO A (L/R) and STEREO B (C) at once, switched on/off together, their level ratio set by CSR.

import type { Draft } from 'immer'
import type { Channel } from './state'

/** TO ST A or TO ST B pressed: in LCR mode both switch together. */
export function toggleToSt(c: Draft<Channel>, which: 'A' | 'B'): void {
  if (c.lcr) {
    c.toStereo = !c.toStereo
    c.toStereoB = c.toStereo
  } else if (which === 'A') c.toStereo = !c.toStereo
  else c.toStereoB = !c.toStereoB
}

const exact = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v)

/**
 * Linear gains from a mono channel at `pan` (−63 … +63) to STEREO A L, R and STEREO B (centre) in LCR mode.
 * CSR 0 % is an ordinary L/R pan with no centre, 100 % an L-C-R pan where the centre feeds only C; between them the two blend.
 * The DM7 RM gives no curves; these are the CL5's (CL5 RM p.36 graphs), TODO(verify) on a DM7.
 */
export function lcrGains(pan: number, csr: number): { l: number; r: number; c: number } {
  const p = Math.max(-1, Math.min(1, pan / 63))
  const a2 = ((p + 1) / 2) * (Math.PI / 2)
  const [l2, r2] = [exact(Math.cos(a2)), exact(Math.sin(a2))]
  const a3 = Math.abs(p) * (Math.PI / 2)
  const [l3, c3, r3] = p < 0 ? [exact(Math.sin(a3)), exact(Math.cos(a3)), 0] : [0, exact(Math.cos(a3)), exact(Math.sin(a3))]
  const k = Math.max(0, Math.min(100, csr)) / 100
  return { l: (1 - k) * l2 + k * l3, r: (1 - k) * r2 + k * r3, c: k * c3 }
}

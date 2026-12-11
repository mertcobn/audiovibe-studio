// MONITOR › Oscillator (UM 7.10.3): sine, pink or white noise at a level into one bus, main L, R,
// LR, M/C or a matrix. The worklet makes the sound; this says how loud and where.

import { dbToGain } from './gains'
import type { X32State } from './state'
export { OSC_DESTS, OSC_TYPES } from './state'

/** The oscillator's linear level (0 while off). */
export const oscGain = (s: X32State): number => (s.osc.on ? dbToGain(s.osc.level) : 0)

/** Worklet nodes it plays into (x32Worklet node order: buses 48-63, main L 64, R 65, C 66, matrices 67-72). */
export function oscNode(dest: string): number[] {
  const bus = /^bus(\d+)$/.exec(dest)
  if (bus) return [47 + Number(bus[1])]
  const mtx = /^mtx(\d+)$/.exec(dest)
  if (mtx) return [66 + Number(mtx[1])]
  return { mainL: [64], mainR: [65], mainLR: [64, 65], mainC: [66] }[dest] ?? []
}

/** The frequency that plays (F1, or F2 when ALT is on). */
export const oscFreq = (s: X32State): number => (s.osc.alt ? s.osc.f2 : s.osc.f1)

/** Display name of a destination. */
export function oscDestName(dest: string): string {
  if (/^bus\d+$/.test(dest)) return `MixBus ${dest.slice(3).padStart(2, '0')}`
  if (/^mtx\d+$/.test(dest)) return `Matrix ${dest.slice(3)}`
  return { mainL: 'Main L', mainR: 'Main R', mainLR: 'Main LR', mainC: 'M/C' }[dest] ?? dest
}


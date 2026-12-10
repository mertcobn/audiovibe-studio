// The effect of an EFFECT rack as the mixer makes it (RM p138-143): a reverb type (reverb.ts) or
// one of the other types (audio/fxTypes.ts). Every type makes its sound from the rack's inputs; the
// rack's outputs carry the input × (100 − MIX BAL)% and the effect × MIX BAL% (rackPath.ts).
// BYPASS on: the input passes unprocessed.

import type { ConsoleState } from './console'
import { coveredBy, rackModule } from './rack'
import { EFFECT_TYPES, withFxStart } from './effect'
import { isReverbType, rackReverb } from './reverb'
import type { RackEffectSettings } from '../audio/rackEffect'

const KNOWN = new Set(EFFECT_TYPES.map((t) => t.type))

/** The effect of EFFECT rack n (1-8), or null when it makes none: no EFFECT mounted, BYPASS on, or an unknown type. */
export function rackEffect(c: ConsoleState, n: number): RackEffectSettings | null {
  if (coveredBy(c, 'fx', n) !== null || rackModule(c, 'fx', n) !== 'EFFECT') return null
  const r = c.racks.fx[n - 1]
  if (isReverbType(r.effect)) return rackReverb(c, n)
  if (r.bypass || !KNOWN.has(r.effect)) return null
  return { kind: 'fx', type: r.effect, params: withFxStart(r.effect, r.fx.params), solo: [...(r.fx.solo ?? [])] }
}

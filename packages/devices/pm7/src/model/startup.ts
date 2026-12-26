// The PM7 with no saved settings. With the site's sounds a line check (Mert, 10 Dec 2026, as on the CL5, X32 and
// DM7): CH 1-26 named after the tracks, head amps set, the inputs patched 1 to 1 from the Rios or the RPio622 (System Setup Guide p.37 does
// that first) and the first outputs playing MIX and STEREO A. Otherwise a console as it leaves the factory: nothing patched
// (System Setup Guide p.37; the PATCH screens do it). Either way the faders are up.

import { RACK_INS, RACK_OUTS } from './patch'
import { createPm7State, type Pm7State } from './state'

export type Pm7Startup = 'lineCheck' | 'plain'

/** The CL5 line check (packages/devices/cl5/src/model/lineCheck.ts): name and head amp, dB (the PM7 has the same scale). */
const LINE_CHECK: [string, number][] = [
  ['Kick In', 20], ['Kick Out', 25], ['SnareUp1', 25], ['SnareUp2', 25], ['SnareDn', 25], ['Hi-Hat', 30], ['Ride', 30],
  ['OH L', 25], ['OH R', 25], ['Crash 1', 30], ['Crash 2', 30], ['Tom 1', 25], ['Tom 2', 25], ['Tom 3', 25],
  ['Bass DI', 10], ['BassCab', 25], ['AcGtr DI', 10], ['AcGtr Hi', 35], ['AcGtr Lo', 35],
  ['EGtr 1', 30], ['EGtr 2', 30], ['EGtr 3', 30], ['EGtr 4', 30], ['EGtr 5', 30], ['Lead Vox', 35], ['Vox Harm', 35],
]
const outs = (mixes: number) => [...Array.from({ length: mixes }, (_, i) => `mix ${i + 1}`), 'st a l', 'st a r']

/** `rack`: the UNIT ID of the RPio622 the sounds come through, null for the Rios on Dante. */
export function startupState(mode: Pm7Startup, rack: number | null = null): Pm7State {
  const s = createPm7State()
  for (const c of s.channels) c.fader = 0
  if (mode === 'plain') return s
  s.patch.inputs = s.channels.map((_, i) => (rack === null ? `DANTE ${i + 1}` : i < 64 ? `RPIO ${(rack - 1) * RACK_INS + i + 1}` : ''))
  s.patch.outputs.splice(0, 8, ...outs(6))
  if (rack === null) s.patch.dante.splice(0, 16, ...outs(14))
  else s.patch.twin.splice((rack - 1) * RACK_OUTS, 16, ...outs(14))
  LINE_CHECK.forEach(([name, gain], i) => {
    Object.assign(s.channels[i], { name, gain, pan: name.endsWith(' L') ? -63 : name.endsWith(' R') ? 63 : 0 })
  })
  return s
}

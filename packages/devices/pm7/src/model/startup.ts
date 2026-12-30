// The PM7 with no saved settings. With the site's sounds a line check (Mert, 10 Dec 2026, as on the CL5, X32 and
// DM7): CH 1-26 named after the tracks, head amps set, the inputs patched 1 to 1 from the Rios or the RPio622 (System Setup Guide p.37 does
// that first) and the first outputs playing MIX and STEREO A. The DAW and uploads: the same patch, factory names and gains.
// With no source a console as it leaves the factory: nothing patched (System Setup Guide p.37; the PATCH screens do it). Either way the faders are up.

import type { Draft } from 'immer'
import { RACK_INS, RACK_OUTS } from './patch'
import { createPm7State, type Pm7State } from './state'

export type Pm7Startup = 'lineCheck' | 'plain'

/**
 * Name and head amp, dB. Not the CL5's gains: those only match the tracks' peaks, so the guitars covered everything
 * else and STEREO A clipped. These are a rough balance with every fader at 0 dB (Mert, 26 Dec 2026: "hepsi gelsin ama
 * abartmadan"), set from the loudness of each file: voice on top, then kick, snare, bass, toms, the guitars under
 * them, cymbals last; the whole song peaks at about -1 dBFS on STEREO A.
 */
const LINE_CHECK: [string, number][] = [
  ['Kick In', 15], ['Kick Out', 19], ['SnareUp1', 24], ['SnareUp2', 18], ['SnareDn', 22], ['Hi-Hat', 23], ['Ride', 29],
  ['OH L', 22], ['OH R', 22], ['Crash 1', 24], ['Crash 2', 27], ['Tom 1', 17], ['Tom 2', 22], ['Tom 3', 22],
  ['Bass DI', 5], ['BassCab', 21], ['AcGtr DI', 5], ['AcGtr Hi', 31], ['AcGtr Lo', 31],
  ['EGtr 1', 21], ['EGtr 2', 22], ['EGtr 3', 19], ['EGtr 4', 19], ['EGtr 5', 19], ['Lead Vox', 35], ['Vox Harm', 33],
]
/** The line check's gains until 26 Dec 2026 (the CL5's), still in consoles saved then. */
const OLD_GAINS = [20, 25, 25, 25, 25, 30, 30, 25, 25, 30, 30, 25, 25, 25, 10, 25, 10, 35, 35, 30, 30, 30, 30, 30, 35, 35]
const outs = (mixes: number) => [...Array.from({ length: mixes }, (_, i) => `mix ${i + 1}`), 'st a l', 'st a r']

/**
 * `rack`: the UNIT ID of the RPio622 the sounds come through, null for the Rios on Dante. `patched`: patched 1 to 1;
 * the line check always is, a plain start when there is a source (the DAW, uploads).
 */
export function startupState(mode: Pm7Startup, rack: number | null = null, patched = mode === 'lineCheck'): Pm7State {
  const s = createPm7State()
  for (const c of s.channels) c.fader = 0
  if (!patched) return s
  s.patch.inputs = s.channels.map((_, i) => (rack === null ? `DANTE ${i + 1}` : i < 64 ? `RPIO ${(rack - 1) * RACK_INS + i + 1}` : ''))
  s.patch.outputs.splice(0, 8, ...outs(6))
  // the first Rio's OUTPUTs play the same as the rack's: a loudspeaker on either is heard
  s.patch.dante.splice(0, 16, ...outs(14))
  if (rack !== null) s.patch.twin.splice((rack - 1) * RACK_OUTS, 16, ...outs(14))
  if (mode === 'lineCheck') LINE_CHECK.forEach(([name, gain], i) => {
    Object.assign(s.channels[i], { name, gain, pan: name.endsWith(' L') ? -63 : name.endsWith(' R') ? 63 : 0 })
  })
  return s
}

/**
 * The source changed on a console that is open or saved: away from the site's sounds, a channel still
 * named, gained or panned as the line check left it goes back to the factory's (its microphone gain
 * would drive a DAW far too hot); to the site's sounds, an untouched channel takes the line check.
 * What the user changed stays, and so does the patch: the new source comes in where the old one did.
 */
export function convertStartup(d: Draft<Pm7State>, mode: Pm7Startup): void {
  const [from, to] = mode === 'plain' ? [startupState('lineCheck'), startupState('plain')] : [startupState('plain'), startupState('lineCheck')]
  LINE_CHECK.forEach((_, k) => {
    const c = d.channels[k]
    const a = from.channels[k]
    const b = to.channels[k]
    if (mode === 'lineCheck' && (c.name !== a.name || c.gain !== a.gain)) return
    if (c.name === a.name) c.name = b.name
    if (c.gain === a.gain || (mode === 'plain' && c.gain === OLD_GAINS[k])) c.gain = b.gain
    if (a.pan !== b.pan && c.pan === a.pan) c.pan = b.pan
  })
}

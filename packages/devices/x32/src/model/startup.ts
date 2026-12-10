// How a new X32 opens in a project (spec 2026-12-11, like the CL5's): with the site's sounds a "line
// check" (CH 1-26 named after the tracks, the CL5 line check's preamp gains on the X32 scale, stereo
// pairs panned), otherwise factory names and gains. Either way the channels and MAIN are at 0 dB so the
// source is heard at once.

import { CHANNELS, createX32State, type X32State } from './state'

export type X32Startup = 'lineCheck' | 'plain'

/** The CL5 line check (packages/devices/cl5/src/model/lineCheck.ts) on the X32: gain = CL5 head amp − 7 dB. */
const LINE_CHECK: [string, number][] = [
  ['Kick In', 13], ['Kick Out', 18], ['SnareUp1', 18], ['SnareUp2', 18], ['SnareDn', 18], ['Hi-Hat', 23], ['Ride', 23],
  ['OH L', 18], ['OH R', 18], ['Crash 1', 23], ['Crash 2', 23], ['Tom 1', 18], ['Tom 2', 18], ['Tom 3', 18],
  ['Bass DI', 3], ['BassCab', 18], ['AcGtr DI', 3], ['AcGtr Hi', 28], ['AcGtr Lo', 28],
  ['EGtr 1', 23], ['EGtr 2', 23], ['EGtr 3', 23], ['EGtr 4', 23], ['EGtr 5', 23], ['Lead Vox', 28], ['Vox Harm', 28],
]
const CL5_TO_X32 = -7

export function startupState(mode: X32Startup): X32State {
  const s = createX32State()
  for (let k = 0; k < CHANNELS + 6; k++) s.strips[k].fader = 0
  s.main.fader = 0
  if (mode === 'lineCheck') {
    LINE_CHECK.forEach(([name, gain], k) => {
      const c = s.strips[k]
      c.name = name
      c.gain = gain + CL5_TO_X32
      if (name.endsWith(' L')) c.pan = -100
      if (name.endsWith(' R')) c.pan = 100
    })
  }
  return s
}

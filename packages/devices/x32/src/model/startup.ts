// How a new X32 opens in a project (spec 2026-12-11, like the CL5's): with the site's sounds a "line
// check" (CH 1-26 named after the tracks, the CL5 line check's preamp gains on the X32 scale, stereo
// pairs panned), otherwise factory names and gains. Either way the channels and MAIN are at 0 dB so the
// source is heard at once.

import type { Draft } from 'immer'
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

/**
 * The source changed on a console that is open or saved: away from the site's sounds, a channel still
 * named, gained or panned as the line check left it goes back to the factory's (its microphone gain
 * would drive a DAW or an upload far too hot); to the site's sounds, an untouched channel takes the line
 * check. What the user changed stays.
 */
export function convertStartup(d: Draft<X32State>, mode: X32Startup): void {
  const [from, to] = mode === 'plain' ? [startupState('lineCheck'), startupState('plain')] : [startupState('plain'), startupState('lineCheck')]
  LINE_CHECK.forEach((_, k) => {
    const c = d.strips[k]
    const a = from.strips[k]
    const b = to.strips[k]
    if (mode === 'lineCheck' && (c.name !== a.name || c.gain !== a.gain)) return
    if (c.name === a.name) c.name = b.name
    if (c.gain === a.gain) c.gain = b.gain
    if (a.pan !== b.pan && c.pan === a.pan) c.pan = b.pan
  })
}

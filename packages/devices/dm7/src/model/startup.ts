// The DM7 with no saved state (Mert, 10 Dec 2026, like the X32's model/startup.ts): with the site's
// sounds a line check, otherwise the factory console; faders at 0 dB either way. The site's sounds reach the DM7
// from a Rio over Dante, which the factory patch puts on CH 33 on (model/patch.ts), so the line check names
// CH 33-58 after the tracks (the CL5's head amps: the DM7 has the same scale) and the left and centre bays
// show CH 25-48.

import type { Draft } from 'immer'
import { createDm7State, type Dm7State } from './state'

export type Dm7Startup = 'lineCheck' | 'plain'

/** The first line-check channel (0-based): CH 33, where DANTE 1 plays. */
export const LINE_CHECK_FIRST = 32

/** The CL5 line check (packages/devices/cl5/src/model/lineCheck.ts): name and head amp, dB. */
const LINE_CHECK: [string, number][] = [
  ['Kick In', 20], ['Kick Out', 25], ['SnareUp1', 25], ['SnareUp2', 25], ['SnareDn', 25], ['Hi-Hat', 30], ['Ride', 30],
  ['OH L', 25], ['OH R', 25], ['Crash 1', 30], ['Crash 2', 30], ['Tom 1', 25], ['Tom 2', 25], ['Tom 3', 25],
  ['Bass DI', 10], ['BassCab', 25], ['AcGtr DI', 10], ['AcGtr Hi', 35], ['AcGtr Lo', 35],
  ['EGtr 1', 30], ['EGtr 2', 30], ['EGtr 3', 30], ['EGtr 4', 30], ['EGtr 5', 30], ['Lead Vox', 35], ['Vox Harm', 35],
]

export function startupState(mode: Dm7Startup): Dm7State {
  const s = createDm7State()
  for (const c of s.channels) c.fader = 0
  if (mode === 'lineCheck') {
    s.ui.layerL = 2
    s.ui.layerC = 3
    LINE_CHECK.forEach(([name, gain], k) => {
      const c = s.channels[LINE_CHECK_FIRST + k]
      c.name = name
      c.gain = gain
      if (name.endsWith(' L')) c.pan = -63
      if (name.endsWith(' R')) c.pan = 63
    })
  }
  return s
}

/**
 * The source changed on a console that is open or saved: away from the site's sounds, a channel still
 * named, gained or panned as the line check left it goes back to the factory's (its microphone gain
 * would drive a DAW far too hot); to the site's sounds, an untouched channel takes the line check.
 * What the user changed stays.
 */
export function convertStartup(d: Draft<Dm7State>, mode: Dm7Startup): void {
  const [from, to] = mode === 'plain' ? [startupState('lineCheck'), startupState('plain')] : [startupState('plain'), startupState('lineCheck')]
  LINE_CHECK.forEach((_, k) => {
    const c = d.channels[LINE_CHECK_FIRST + k]
    const a = from.channels[LINE_CHECK_FIRST + k]
    const b = to.channels[LINE_CHECK_FIRST + k]
    if (mode === 'lineCheck' && (c.name !== a.name || c.gain !== a.gain)) return
    if (c.name === a.name) c.name = b.name
    if (c.gain === a.gain) c.gain = b.gain
    if (a.pan !== b.pan && c.pan === a.pan) c.pan = b.pan
  })
}

// What the GPI OUT ports put out for a moment or until something else (OM p.327, p.385): FADER START, a recalled scene, a GPI OUT key.
// `ui.gpo` by port: 0 nothing, −1 held, else when its pulse ends, ms. No plug is in the browser: the lamps of the GPI page show it.

import type { Draft } from 'immer'
import { lin, type Param } from './params'
import { OFF_DB, type Pm7State } from './state'
import { levelOf } from './strips'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
const PULSE = 250
export const START_MODES = ['NO ASSIGN', 'FADER START', 'FADER STOP', 'FADER TALLY'] as const
export const HELD = -1

/** The faders that crossed a threshold between two states. */
export function faderStarts(old: Pm7State, next: Pm7State, now = Date.now()): Pm7State {
  const f = next.setup.fstart
  if (old === next || (old.channels === next.channels && old.mixes === next.mixes && old.matrices === next.matrices && old.stereos === next.stereos && old.dcas === next.dcas)) return next
  const gpo = [...next.ui.gpo]
  f.mode.forEach((mode, i) => {
    if (mode === 'NO ASSIGN') return
    for (const id of Object.keys(f.on[i])) {
      const [a, b] = [levelOf(old, id).fader, levelOf(next, id).fader]
      const up = a < f.up && b >= f.up
      const down = a > f.down && b <= f.down
      if (up && mode !== 'FADER STOP') gpo[i] = mode === 'FADER TALLY' ? HELD : now + PULSE
      if (down && mode === 'FADER STOP') gpo[i] = now + PULSE
      if (down && mode === 'FADER TALLY') gpo[i] = 0
    }
  })
  return gpo.every((v, i) => v === next.ui.gpo[i]) ? next : { ...next, ui: { ...next.ui, gpo } }
}
/** The outputs of a scene: 'T' a trigger, 'Y' a tally, '-' nothing; the first eight are the console's own. */
export function gpiOfScene(d: D, gpi: string, now: number): void {
  // TODO(verify) how long a tally of a scene lasts: here until the next scene with GPI on
  d.ui.gpo.forEach((_, i) => { d.ui.gpo[i] = gpi[i] === 'T' ? now + PULSE : gpi[i] === 'Y' ? HELD : 0 })
}
export function endPulses(d: D, now: number): void {
  d.ui.gpo.forEach((v, i) => { if (v > 0 && v <= now) d.ui.gpo[i] = 0 })
}

/** THRESHOLD: UPSTROKE −138…10 dB, DOWNSTROKE −∞…9.95 dB. */
export function thresholdParam(s: S, which: string): Param {
  const f = (s as D).setup.fstart
  if (which === 'up') return lin(() => f.up, (v) => { f.up = v }, -138, 10, 1, -60, 'fill', 0.05)
  // the lowest is −∞
  return lin(() => f.down, (v) => { f.down = v }, OFF_DB, 9.95, 1, OFF_DB, 'fill', 0.05)
}
}

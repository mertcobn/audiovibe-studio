// CUE keys (RM p.229, CUE mode LAST): one thing is cued at a time, an input channel (ui.cue) or an output
// or DCA strip (ui.cueOut: 'mix n', 'st', 'mono', 'mon', 'dca n'); pressing the lit key again clears it.

import type { Draft } from 'immer'
import type { Dm7State } from './state'

export function toggleCueChannel(d: Draft<Dm7State>, ch: number): void {
  d.ui.cue = d.ui.cue === ch ? -1 : ch
  d.ui.cueOut = ''
}

export function toggleCueOut(d: Draft<Dm7State>, id: string): void {
  d.ui.cueOut = d.ui.cueOut === id ? '' : id
  d.ui.cue = -1
}

export const cuedOut = (s: Dm7State, id: string): boolean => s.ui.cue < 0 && s.ui.cueOut === id

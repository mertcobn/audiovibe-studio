// The Automixer (OM p.256-260): what its buttons do, and the mode each channel is in for the sound (audio/rackParams.ts).

import type { Draft } from 'immer'
import { createAutoCh, type AutoCh, type AutoMode, type Automix } from './rackState'
import type { Pm7State } from './state'

type D = Draft<Pm7State>
type A = Automix | Draft<Automix>
export const AUTO_MODES: AutoMode[] = ['man', 'auto', 'mute']
export const AUTO_METERS = ['gain', 'input', 'output']
export const GROUP_NAMES = 'abcde'
/** The mode a channel is in: OVERRIDE of its group makes it man or mute (OM p.260). */
export const modeNow = (a: A, c: AutoCh | Draft<AutoCh>): AutoMode => (a.override[c.group] ? (c.override ? 'man' : 'mute') : c.mode)
/** Groups in use: only their OVERRIDE, PRESET and MUTE are shown. */
export const usedGroups = (a: A) => [...GROUP_NAMES].map((_, i) => i).filter((g) => a.ch.some((c) => c.group === g))

/** 'group', 'override', 'mode', 'preset' of channel `i`; 'OVERRIDE', 'PRESET', 'MUTE' of group `i`; 'meters', 'reset', 'display'. */
export function pressAuto(d: D, what: string, i: number, v = ''): void {
  const a = d.rack.auto
  const c = a.ch[i]
  switch (what) {
    case 'group': if (c) c.group = (c.group + 1) % GROUP_NAMES.length; return
    case 'override': if (c) c.override = !c.override; return
    // pressed again a mode goes off: the channel is man. TODO(verify) which one is left
    case 'mode': if (c) c.mode = c.mode === v ? 'man' : (v as AutoMode); return
    // the mode PRESET gives is the one the channel stands in when its preset button is touched (its lamp steps on)
    case 'preset': if (c) c.preset = AUTO_MODES[(AUTO_MODES.indexOf(c.preset) + 1) % 3]; return
    case 'OVERRIDE': a.override[i] = !a.override[i]; return
    case 'PRESET': for (const x of a.ch) if (x.group === i) x.mode = x.preset; a.override[i] = a.mute[i] = false; return
    case 'MUTE': a.mute[i] = !a.mute[i]; return
    case 'meters': a.meter = AUTO_METERS[(AUTO_METERS.indexOf(a.meter) + 1) % 3]; return
    case 'reset': a.ch.forEach((x) => { Object.assign(x, { ...createAutoCh(), src: x.src, safe: x.safe }) }); a.override.fill(false); a.mute.fill(false); a.meter = 'gain'
  }
}

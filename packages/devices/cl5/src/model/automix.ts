// Automixer (RM p135-137; parameters RM p275): a 16ch or 8ch Automixer mounted in GEQ rack 1.
// Each channel is in man, auto or mute mode, belongs to group a, b or c and has a weight, an
// override and a preset setting; the master field has OVERRIDE, PRESET and MUTE per group,
// meters and reset. The automix gain (Dugan gain sharing) is made in the mixer (audio/rackDsp.ts);
// the meters show its gain and the channels' levels.

import type { ConsoleState } from './console'
import { rackOutputDests } from './rack'
import { channelLabel } from './ids'

export type AutomixMode = 'man' | 'auto' | 'mute'
export type AutomixGroup = 'a' | 'b' | 'c'
export const AUTOMIX_GROUPS: AutomixGroup[] = ['a', 'b', 'c']
export const AUTOMIX_MODES: AutomixMode[] = ['man', 'auto', 'mute']
export type AutomixMeter = 'gain' | 'input' | 'output'

export interface AutomixChannel {
  group: AutomixGroup
  override: boolean
  mode: AutomixMode
  preset: AutomixMode
  /** The preset button lights once a preset is programmed (RM p137 8). */
  presetSet: boolean
  /** Weight -100 to 15 (RM p275). */
  weight: number
}

export interface AutomixState {
  ch: AutomixChannel[]
  meter: AutomixMeter
  /** Master OVERRIDE and MUTE per group a, b, c (RM p137 1). */
  override: [boolean, boolean, boolean]
  mute: [boolean, boolean, boolean]
}

export const AUTOMIX_CHANNELS = 16
export const WEIGHT_MIN = -100
export const WEIGHT_MAX = 15

/**
 * Initial settings (also reset, RM p137 3). TODO(verify): the RM p135 screenshot is an example
 * (groups a/b/c, several modes); a fresh Automixer is taken as group a, auto, weight 0.0, override
 * off, preset auto (the lit preset dot of the screenshot) not programmed, meters gain.
 */
export function createAutomix(): AutomixState {
  return {
    ch: Array.from({ length: AUTOMIX_CHANNELS }, () => ({ group: 'a' as const, override: false, mode: 'auto' as const, preset: 'auto' as const, presetSet: false, weight: 0 })),
    meter: 'gain',
    override: [false, false, false],
    mute: [false, false, false],
  }
}

/** Channels of the mounted module: 16 or 8 (RM p135). */
export function automixCount(c: ConsoleState): number {
  const m = c.racks.geq[0].module
  return m === '16chAutomixer' ? 16 : m === '8chAutomixer' ? 8 : 0
}

const gi = (g: AutomixGroup) => AUTOMIX_GROUPS.indexOf(g)

/**
 * Mode shown and in effect (RM p136 5): while the group's master OVERRIDE is on, a channel with
 * its override on is in man, the others in mute; turning OVERRIDE off returns the previous mode.
 */
export function effectiveMode(s: AutomixState, i: number): AutomixMode {
  const ch = s.ch[i]
  if (s.override[gi(ch.group)]) return ch.override ? 'man' : 'mute'
  return ch.mode
}

/** man/auto/mute button of a channel (RM p137 7). */
export function setMode(s: AutomixState, i: number, mode: AutomixMode): void {
  s.ch[i].mode = mode
}

/** group button: a → b → c → a (RM p136 4). TODO(verify) how the group is chosen */
export function stepGroup(s: AutomixState, i: number): void {
  const ch = s.ch[i]
  ch.group = AUTOMIX_GROUPS[(gi(ch.group) + 1) % 3]
}

/** preset button: selects the mode PRESET recalls, man → auto → mute (RM p137 8). TODO(verify) */
export function stepPreset(s: AutomixState, i: number): void {
  const ch = s.ch[i]
  ch.preset = ch.presetSet ? AUTOMIX_MODES[(AUTOMIX_MODES.indexOf(ch.preset) + 1) % 3] : ch.preset
  ch.presetSet = true
}

/** Master PRESET of a group: its channels switch to their preset mode (RM p137 1). */
export function pressPreset(s: AutomixState, g: AutomixGroup): void {
  s.ch.forEach((ch) => ch.group === g && (ch.mode = ch.preset))
}

/** Master OVERRIDE / MUTE of a group (RM p137 1). */
export function toggleOverride(s: AutomixState, g: AutomixGroup): void {
  s.override[gi(g)] = !s.override[gi(g)]
}

export function toggleMute(s: AutomixState, g: AutomixGroup): void {
  s.mute[gi(g)] = !s.mute[gi(g)]
}

/** meters button: gain → input → output (RM p137 2). */
export function stepMeter(s: AutomixState): void {
  const order: AutomixMeter[] = ['gain', 'input', 'output']
  s.meter = order[(order.indexOf(s.meter) + 1) % 3]
}

/** Weight slider with the TOUCH AND TURN / multifunction knobs (RM p136 3). TODO(verify) steps (1.0, fine 0.1) */
export function turnWeight(s: AutomixState, i: number, detents: number, fine: boolean): void {
  const v = s.ch[i].weight + detents * (fine ? 0.1 : 1)
  s.ch[i].weight = Math.round(Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, v)) * 10) / 10
}

/**
 * Rack port of Automixer channel k (0-based): channels run L, R of rack 1, then rack 2 … (the
 * 16ch module covers racks 1-8, the 8ch module racks 1-4, RM p128 NOTE).
 */
export function automixPort(k: number, input: boolean): string {
  const n = Math.floor(k / 2) + 1
  const side = k % 2 === 0 ? 'L' : 'R'
  return input ? `GEQIN${n}${side}` : `GEQ${n}${side}`
}

/**
 * Channel number field (RM p137 6): the channel the Automixer channel is inserted into, from its
 * input source or output destination; "----" when not patched.
 */
export function automixChannelName(c: ConsoleState, k: number): string {
  const src = c.patch.output[automixPort(k, true)] ?? rackOutputDests(c, automixPort(k, false))[0] ?? null
  if (!src) return '----'
  const m = /^INS[12]:(.+)$/.exec(src)
  const id = m ? m[1] : src
  return c.channels[id]?.name ?? channelLabel(id)
}

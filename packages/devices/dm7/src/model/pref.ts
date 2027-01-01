// What the PREFERENCE switches do (RM p.100-102), and the TOUCH AND TURN fields that are named by their path in the state.

import { original, type Draft } from 'immer'
import { turnDyn, type DynParam } from './dynamics'
import { CHANNELS, GAIN_MAX, GAIN_MIN, OFF_DB, type Dm7State } from './state'

/** Selects 'ch n' or an output or DCA strip. */
export function selectStrip(d: Draft<Dm7State>, id: string): void {
  if (id.startsWith('ch ')) Object.assign(d.ui, { selected: Number(id.slice(3)) - 1, selOut: '' })
  else d.ui.selOut = id
}
/** Auto Channel Select: an [ON] key or fader was used. */
export function autoSelect(d: Draft<Dm7State>, id: string): void {
  if (id.startsWith('ch ') ? d.pref.autoIn : d.pref.autoOut) selectStrip(d, id)
}
/** Use Fader Touch: the fader was only touched. */
export const touchSelect = (d: Draft<Dm7State>, id: string): void => { if (d.pref.autoTouch) selectStrip(d, id) }

/** A mute group that is on mutes the channel, unless it is MUTE SAFE (the sound does the same: gains.ts). */
const groupMuted = (s: Dm7State, ch: number) => !s.channels[ch].muteSafe && s.channels[ch].muteGroups.some((on, i) => on && s.muteGroups[i])
/** A DCA the channel belongs to is muted ([ON] of the DCA off). */
const dcaMuted = (s: Dm7State, ch: number) => s.channels[ch].dca.some((on, g) => on && s.dcas[g]?.mute)

/** A channel's [ON] key: its send during SENDS ON FADER, the override of its mute group, or the channel (RM p.101, [ON] Keys). */
export function pressOn(d: Draft<Dm7State>, ch: number): void {
  const c = d.channels[ch]
  if (d.ui.sof >= 0 && d.pref.sofOn === 'Send') c.sends[d.ui.sof].on = !c.sends[d.ui.sof].on
  else if (d.pref.muteOn === 'Override' && !c.mute && groupMuted(d as Dm7State, ch)) c.over = !c.over
  else c.mute = !c.mute
}
/**
 * The [ON] key's lamp: off when the channel is off; flashing when the channel is on but a mute group (not
 * overridden) or a muted DCA silences it (RM "Using DCAs" step 5, "Temporary Unmute Function During Mute":
 * the ON button flashes); during SENDS ON FADER with [ON] = Send, the send's on/off.
 */
export function onState(s: Dm7State, ch: number): 'on' | 'off' | 'blink' {
  const c = s.channels[ch]
  if (s.ui.sof >= 0 && s.pref.sofOn === 'Send') return c.sends[s.ui.sof].on ? 'on' : 'off'
  return channelOnState(s, ch)
}
/** The channel's own ON state, as the screens' ON buttons show it (no SENDS ON FADER). */
export function channelOnState(s: Dm7State, ch: number): 'on' | 'off' | 'blink' {
  const c = s.channels[ch]
  if (c.mute) return 'off'
  if ((!c.over && groupMuted(s, ch)) || dcaMuted(s, ch)) return 'blink'
  return 'on'
}
/** Whether the [ON] key is lit steadily. */
export const onLit = (s: Dm7State, ch: number): boolean => onState(s, ch) === 'on'

/** After every edit: an override ends with its mute group, and each bank remembers what was selected in it. */
export function settle(prev: Dm7State, d: Draft<Dm7State>): void {
  // read from the plain state: this runs on every step of a fader
  const now = (original(d) ?? d) as Dm7State
  if (now.muteGroups !== prev.muteGroups || now.channels !== prev.channels) now.channels.forEach((c, i) => { if (c.over && !groupMuted(now, i)) d.channels[i].over = false })
  const { selOut, selected, lastIn, lastOut } = now.ui
  // another bank or layer on either bay ends a DCA Roll-out
  if (now.ui.roll.dca >= 0 && (['bank', 'bankC', 'layerL', 'layerC', 'dawL', 'dawC'] as const).some((k) => now.ui[k] !== prev.ui[k])) d.ui.roll.dca = -1
  const layer = Math.floor(selected / 12)
  if (selOut) { if (selOut !== lastOut && /^(mix|st|mono)/.test(selOut)) d.ui.lastOut = selOut } else if (lastIn[layer] !== selected) d.ui.lastIn[layer] = selected
}

/** [FADER BANK] > [SEL] Link: the strip selected last in the bank is selected again. `layer`: the 12 channels it shows. */
export function bankSelect(d: Draft<Dm7State>, bank: number, layer: number): void {
  if (bank === 1 && d.pref.bankSelOut && d.ui.lastOut) d.ui.selOut = d.ui.lastOut
  if ((bank === 0 && d.pref.bankSelIn) || (bank === 3 && d.pref.bankSelCustom)) {
    const ch = d.ui.lastIn[layer]
    if (ch >= 0) selectStrip(d, `ch ${ch + 1}`)
  }
}

type Rule = [lo: number, hi: number, step: number] | 'freq' | 'level'
/** By 'parent.key' or by key. */
const RULES: Record<string, Rule> = {
  level: 'level', 'osc.level': [-96, 0, 1], level2: [-96, 0, 1], 'cues.level': [-30, 10, 1], 'talkback.level': [-96, 10, 1], 'comm.level': [-96, 10, 1],
  freq: 'freq', freq2: 'freq', hpf: 'freq', lpf: 'freq', width: [0.1, 10, 0.1], interval: [1, 30, 1],
  gain: [GAIN_MIN, GAIN_MAX, 1], dim: [-96, 0, 1], dimLevel: [-40, 0, 1], cueThreshold: [-60, 10, 1], phones: [-96, 10, 1], levelB: [-96, 10, 1],
  inTrim: [-20, 20, 0.5], dcaTrim: [-20, 20, 0.5], outTrim: [-20, 20, 0.5], inGain: [-96, 24, 0.5], outGain: [-96, 24, 0.5], att: [-96, 0, 0.5], 'sub.att': [-96, 24, 0.5],
  key: [-1, CHANNELS - 1, 1], offset: [0, 99, 0.5], fade: [0, 60, 0.5], chTime: [0, 60, 0.5], chOffset: [0, 60, 0.5], dcaTime: [0, 60, 0.5], dcaOffset: [0, 60, 0.5], ms: [0, 1000, 0.1], csr: [0, 100, 1], pan: [-63, 63, 1], 'loudness.target': [-40, 0, 1], 'loudness.tol': [0, 10, 0.5],
  contrast: [0, 15, 1], lcd: [0, 15, 1], bar: [0, 15, 1], panel: [0, 15, 1], screen: [1, 4, 1],
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Turns 'f:<path in the state>' or a dynamics parameter 'd:<ch>.<dyn1|dyn2>.<param>' by n detents; false when `id` is neither. */
export function turnField(d: Draft<Dm7State>, id: string, n: number): boolean {
  if (id.startsWith('d:')) {
    const [ch, k, p] = id.slice(2).split('.')
    const x = d.channels[Number(ch)]?.[k as 'dyn1' | 'dyn2']
    if (x) turnDyn(x, p as DynParam, n)
    return true
  }
  if (!id.startsWith('f:')) return false
  const path = id.slice(2).split('.')
  const last = path.pop()!
  let at = d as unknown as Record<string, unknown>
  for (const k of path) { at = at?.[k] as Record<string, unknown>; if (!at) return true }
  const v = at[last]
  // a list's entries go by the list's name: 'fader.chTime.3', 'monitor.cues.1.level'
  const names = [...path, last].filter((k) => !/^\d+$/.test(k))
  const rule = RULES[names.slice(-2).join('.')] ?? RULES[names.at(-1)!]
  if (typeof v !== 'number' || !rule) return true
  if (rule === 'freq') at[last] = clamp(Math.round(v * Math.pow(2, n / 12) * 10) / 10, 20, 20000)
  else if (rule === 'level') { const w = v <= OFF_DB ? (n > 0 ? -61 + n : OFF_DB) : v + n; at[last] = w < -60 ? OFF_DB : Math.min(10, w) } else at[last] = clamp(Math.round((v + n * rule[2]) * 100) / 100, rule[0], rule[1])
  return true
}

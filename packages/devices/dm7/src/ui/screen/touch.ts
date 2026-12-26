// What the DM7's three touch screens show and do (RM p.34-36, 52-60), kept apart from the drawing
// (ui/Screens.tsx): number formats as the screens print them, the 12 strips of a bay under the FADER
// BANK, TOUCH AND TURN (a touched field takes the knob: `ui.tt`), the EQ curve, the utility screen's
// USER DEFINED KEYS banks and the name keyboard.

import { stepScene } from '../../model/panel'
import type { Draft } from 'immer'
import { eqCurve } from '../../model/eq'
import { turnRack } from '../../model/rack'
import { turnCont } from './specs'
import { storeScene } from '../../model/scenes'
import { CHANNELS, GAIN_MAX, GAIN_MIN, MIXES, OFF_DB, type Channel, type Dm7State } from '../../model/state'

export function fmtDb(db: number): string {
  return db <= OFF_DB ? '-∞' : db.toFixed(2)
}

export function fmtPan(p: number): string {
  return p === 0 ? 'C' : p < 0 ? `L${-p}` : `R${p}`
}

export function fmtFreq(f: number): string {
  if (f >= 10000) return `${(f / 1000).toFixed(1)}k`
  if (f >= 1000) return `${(f / 1000).toFixed(2)}k`
  return f < 100 ? f.toFixed(1) : `${Math.round(f)}`
}

/** Channel colours as set on the photo's console, by 4-channel group (CH 1-4 blue … CH 21-24 green). */
const GROUP_COLORS = ['#0070c8', '#b8b50c', '#d4568f', '#b42eac', '#0c9ab0', '#04a066']
export const MIX_COLOR = '#e08a0c'
export const DCA_COLOR = '#d8d8d8'

export interface BayStrip {
  kind: 'ch' | 'mix' | 'dca' | 'daw'
  /** Index into channels / mixes / dcas. */
  n: number
  id: string
  name: string
  color: string
  selected: boolean
  fader: number
  on: boolean
}

/** The 12 strips the left (0) or centre (1) bay shows under the FADER BANK (OUT: MIX, DCA: DCA, else the bay's layer). */
export function bayStrips(s: Dm7State, bay: 0 | 1): BayStrip[] {
  const ui = s.ui
  const bank = bay ? ui.bankC : ui.bank
  const daw = bank === 2 ? (bay ? ui.dawC : ui.dawL) : -1
  return Array.from({ length: 12 }, (_, i): BayStrip => {
    if (daw >= 0) {
      const t = s.daw.tracks[daw + i]
      return { kind: 'daw', n: daw + i, id: `DAW ${daw + i + 1}`, name: `TR ${daw + i + 1}`, color: DCA_COLOR, selected: false, fader: t.fader, on: !t.mute }
    }
    if (bank === 1 || bank === 2) {
      const n = bay * 12 + i
      const mix = bank === 1
      const b = mix ? s.mixes[n] : s.dcas[n]
      return { kind: mix ? 'mix' : 'dca', n, id: `${mix ? 'MIX' : 'DCA'} ${n + 1}`, name: b.name, color: mix ? MIX_COLOR : DCA_COLOR, selected: false, fader: b.fader, on: !b.mute }
    }
    const n = Math.min(CHANNELS - 1, 12 * (bay ? ui.layerC : ui.layerL) + i)
    const c = s.channels[n]
    return { kind: 'ch', n, id: `CH ${n + 1}`, name: c.name, color: GROUP_COLORS[Math.floor(n / 4) % GROUP_COLORS.length], selected: ui.selected === n, fader: c.fader, on: !c.mute }
  })
}

export const channelColor = (n: number) => GROUP_COLORS[Math.floor(n / 4) % GROUP_COLORS.length]

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const round = (v: number, step: number) => Math.round(v / step) * step
/** One detent of a level knob: 1 dB above −60, from −∞ straight to −60. */
function stepLevel(db: number, n: number, max = 10): number {
  if (db <= OFF_DB) return n > 0 ? -60 + (n - 1) : OFF_DB
  const v = db + n
  return v < -60 ? OFF_DB : Math.min(max, v)
}
const stepFreq = (f: number, n: number) => clamp(Math.round(f * Math.pow(2, n / 12) * 10) / 10, 20, 20000)

/** Points a channel's field at the TOUCH AND TURN knob (and selects that channel). */
export function setTt(d: Draft<Dm7State>, ch: number, id: string): void {
  d.ui.selected = ch
  d.ui.selOut = ''
  d.ui.tt = id
}

/**
 * Turns the field under TOUCH AND TURN by n detents. Ids: gain, dgain, pan, fader, hpf, eq{b}f / eq{b}g /
 * eq{b}q (band 0-3), dyn1 / dyn2 (threshold), send{m} (MIX m+1).
 */
export function turnTt(d: Draft<Dm7State>, n: number): void {
  const id = d.ui.tt
  if (id === 'cont') return turnCont(d, n)
  if (turnRack(d, id, n)) return
  const c = d.channels[d.ui.selected]
  if (!c) return
  const eq = /^eq(\d)([fgq])$/.exec(id)
  const send = /^send(\d+)$/.exec(id)
  if (id === 'gain') c.gain = clamp(c.gain + n, GAIN_MIN, GAIN_MAX)
  else if (id === 'dgain') c.dgain = clamp(round(c.dgain + n * 0.5, 0.5), -96, 24)
  else if (id === 'pan') c.pan = clamp(c.pan + n, -63, 63)
  else if (id === 'fader') c.fader = stepLevel(c.fader, n)
  else if (id === 'hpf') c.hpf.freq = stepFreq(c.hpf.freq, n)
  else if (id === 'dyn1' || id === 'dyn2') c[id].threshold = clamp(c[id].threshold + n, -54, 0)
  else if (send && +send[1] < MIXES) c.sends[+send[1]].level = stepLevel(c.sends[+send[1]].level, n)
  else if (eq) {
    const b = c.eq.bands[+eq[1]]
    if (!b) return
    if (eq[2] === 'f') b.freq = stepFreq(b.freq, n)
    else if (eq[2] === 'g') b.gain = clamp(round(b.gain + n * 0.5, 0.5), -18, 18)
    else b.q = clamp(Math.round(b.q * Math.pow(2, n / 6) * 10) / 10, 0.1, 16)
  }
}

/**
 * The channel's EQ + HPF response in dB at f (for the screens' curves): band 1 low shelf, band 4 high
 * shelf, bands 2-3 bells (width from Q, in octaves), HPF −12 dB/oct.
 */
/** The EQ graph's response at f, dB: the same filters the sound uses (model/eq.ts, its TYPE included). */
export function eqResponse(c: Channel, f: number): number {
  return eqCurve(c, [f])[0]
}

/** USER DEFINED KEYS banks 1-4 of the utility screen: four text lines per key. */
export const UDK_BANKS: string[][][] = [
  Array.from({ length: 12 }, (_, k) => ['MUTE', 'GROUP', `${k + 1}`, '']),
  Array.from({ length: 12 }, (_, k) => ['SENDS ON', 'FADER', `MIX ${k + 1}`, 'THIS BAY']),
  Array.from({ length: 12 }, (_, k) => ['SENDS ON', 'FADER', `MIX ${k + 13}`, 'THIS BAY']),
  [['TALKBACK', 'ON', '', ''], ['SCENE', 'DEC', '', ''], ['SCENE', 'INC', '', ''], ['ENCODER', 'MODE', 'PAN', ''],
    ...Array.from({ length: 8 }, (_, k) => ['FADER', 'BANK', `CH ${k * 12 + 1}-${k * 12 + 12}`, ''])],
]

export function udkPress(d: Draft<Dm7State>, bank: number, k: number): void {
  if (bank === 0) d.muteGroups[k] = !d.muteGroups[k]
  else if (bank === 1 || bank === 2) {
    const mix = (bank - 1) * 12 + k
    d.ui.sof = d.ui.sof === mix ? -1 : mix
  } else if (k === 0) d.ui.talkback = !d.ui.talkback
  else if (k === 1) stepScene(d, -1)
  else if (k === 2) stepScene(d, 1)
  else if (k === 3) d.ui.encoder = d.ui.encoder === 'pan' ? 'gain' : 'pan'
  else {
    d.ui.bank = 0
    d.ui.layerL = k - 4
  }
}

export function udkLit(s: Dm7State, bank: number, k: number): boolean {
  if (bank === 0) return s.muteGroups[k]
  if (bank === 1 || bank === 2) return s.ui.sof === (bank - 1) * 12 + k
  if (k === 0) return s.ui.talkback
  if (k === 3) return s.ui.encoder === 'pan'
  return k > 3 && s.ui.bank === 0 && s.ui.layerL === k - 4
}

/** The name keyboard over the centre screen: the selected channel's name, or the title of the scene to store (SCENE Store). */
export function kbdOpen(d: Draft<Dm7State>, target: 'ch' | 'scene' = 'ch'): void {
  d.ui.kbdFor = target
  d.ui.kbd = target === 'scene' ? (d.scenes.find((x) => x.no === d.ui.scene)?.title ?? 'No Title') : d.channels[d.ui.selected].name
  d.ui.kbdOn = true
}

export const NAME_MAX = 16

/** A key of the name keyboard: a character, 'SPACE', 'BS', 'OK' or 'CANCEL'. */
export function kbdType(d: Draft<Dm7State>, key: string): void {
  if (key === 'OK' && d.ui.kbdFor === 'scene') storeScene(d, Math.max(1, d.ui.scene), d.ui.kbd)
  else if (key === 'OK') d.channels[d.ui.selected].name = d.ui.kbd
  if (key === 'OK' || key === 'CANCEL') {
    d.ui.kbdOn = false
    return
  }
  if (key === 'BS') d.ui.kbd = d.ui.kbd.slice(0, -1)
  else if (d.ui.kbd.length < NAME_MAX) d.ui.kbd += key === 'SPACE' ? ' ' : key
}

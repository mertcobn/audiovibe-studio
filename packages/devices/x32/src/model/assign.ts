// ASSIGN (UM p16, 7.12): four knobs and eight buttons in three sets, A, B, C; each control has a
// target (targets.ts) the user picks on the ASSIGN page. This turns targets into what the front panel
// turns and presses.

import type { Draft } from 'immer'
import { formatParam, FX_DEFS } from './fx'
import { commandKey } from './midi'
import { isMidiTarget, jumpOf, SCREEN_TABS } from './targets'
import { FADER_MAX, OFF_DB, type X32State } from './state'
export { BUTTON_TARGETS, factoryAssign, KNOB_TARGETS } from './targets'

export interface AssignKnob {
  name: string
  text: string
  value: number
  min: number
  max: number
  step: number
  set: (d: Draft<X32State>, v: number) => void
}

export interface AssignButton {
  name: string
  on: boolean
  press: (d: Draft<X32State>) => void
  /** Let go (a MIDI push button). */
  release?: (d: Draft<X32State>) => void
}

const lvl = (v: number) => (v <= OFF_DB ? '-oo' : `${v > 0 ? '+' : ''}${v.toFixed(1)}`)
const level = (name: string, v: number, set: (d: Draft<X32State>, v: number) => void): AssignKnob => ({ name, text: lvl(v), value: v, min: OFF_DB, max: FADER_MAX, step: 0.5, set })
const NONE_KNOB: AssignKnob = { name: '', text: '', value: 0, min: 0, max: 1, step: 1, set: () => {} }
const NONE_BUTTON: AssignButton = { name: '', on: false, press: () => {} }

/** The effect parameter a knob turns: reverbs' decay, otherwise the first. */
const fxMain = (type: string) => (type === 'DLY' || type === 'CHAM' || type === 'VREV' || type === 'VRM' || type === 'HALL' || type === 'PLAT' || type === 'ROOM' || type === 'RPLT' || type === 'AMBI' ? 1 : 0)

type Fader = { fader: number; mute: boolean }
/** The fader-and-mute thing a target names ('ch5', 'aux2', 'bus3', 'mtx1', 'dca4'), or null. */
function channel(d: X32State | Draft<X32State>, kind: string, n: number): Fader | null {
  const k = n - 1
  if (kind === 'ch' && k < 32) return d.strips[k]
  if (kind === 'aux' && k < 8) return d.strips[32 + k]
  if (kind === 'bus' && k < 16) return d.buses[k]
  if (kind === 'mtx' && k < 6) return d.matrices[k]
  if (kind === 'dca' && k < 8) return d.dcas[k]
  return null
}

const LABELS: Record<string, string> = { ch: 'Ch', aux: 'Aux', bus: 'Bus', mtx: 'Mtx', dca: 'DCA' }
const label = (kind: string, n: number) => `${LABELS[kind] ?? kind}${n}`

/** 'CC20 Ch3', 'PC Ch2', 'Note61 Ch1': a MIDI command's name. */
export function midiName(target: string): string {
  const [kind, ch, n] = target.split(':')
  return `${{ mcc: 'CC', mpc: 'PC', mnote: 'Note' }[kind]}${n ?? ''} Ch${ch}`
}

/** What one knob target does. */
export function knob(s: X32State, target: string): AssignKnob {
  if (isMidiTarget(target, true)) {
    const v = s.ui.midi[target] ?? 0
    return { name: midiName(target), text: `${v + (target.startsWith('mpc') ? 1 : 0)}`, value: v, min: 0, max: 127, step: 1, set: (d, x) => void (d.ui.midi[target] = Math.round(x)) }
  }
  const fx = /^fx(\d)p$/.exec(target)
  if (fx) {
    const i = Number(fx[1]) - 1
    const f = s.fx[i]
    if (!f) return NONE_KNOB
    const k = fxMain(f.type)
    const p = FX_DEFS[f.type].params[k]
    return { name: `FX${i + 1} ${p.name.toLowerCase()}`, text: formatParam(p, f.params[k]), value: f.params[k], min: p.min, max: p.max, step: p.step ?? (p.max - p.min) / 200, set: (d, v) => void (d.fx[i].params[k] = v) }
  }
  const ch = /^(ch|aux|bus|mtx|dca)(\d+)lvl$/.exec(target)
  if (ch) {
    const c = channel(s, ch[1], Number(ch[2]))
    if (!c) return NONE_KNOB
    return level(`${label(ch[1], Number(ch[2]))} lvl`, c.fader, (d, v) => void (channel(d as X32State, ch[1], Number(ch[2]))!.fader = v))
  }
  switch (target) {
    case 'mainlvl': return level('Main lvl', s.main.fader, (d, v) => void (d.main.fader = v))
    case 'monlvl': return level('Monitor', s.monitor.level, (d, v) => void (d.monitor.level = v))
    case 'phoneslvl': return level('Phones', s.monitor.phones, (d, v) => void (d.monitor.phones = v))
    case 'talklvl': return level('Talk lvl', s.talk.level, (d, v) => void (d.talk.level = v))
    case 'osclvl': return { ...level('Osc lvl', s.osc.level, (d, v) => void (d.osc.level = Math.min(0, v))), max: 0 }
  }
  return NONE_KNOB
}

/** What one button target does. */
export function button(s: X32State, target: string): AssignButton {
  if (isMidiTarget(target, false)) {
    const key = commandKey(target)
    const on = (s.ui.midi[key] ?? 0) > 0
    const put = (v: number) => (d: Draft<X32State>) => void (d.ui.midi[key] = v)
    return target.endsWith(':toggle') ? { name: midiName(key), on, press: put(on ? 0 : 127) } : { name: midiName(key), on, press: put(127), release: put(0) }
  }
  const fx = /^fx(\d)mute$/.exec(target)
  if (fx) {
    const i = Number(fx[1]) - 1
    return { name: `FX${i + 1} mute`, on: s.strips[40 + 2 * i].mute, press: (d) => {
      const m = !d.strips[40 + 2 * i].mute
      d.strips[40 + 2 * i].mute = m
      d.strips[41 + 2 * i].mute = m
    } }
  }
  const ch = /^(ch|aux|bus|mtx|dca)(\d+)mute$/.exec(target)
  if (ch) {
    const c = channel(s, ch[1], Number(ch[2]))
    if (!c) return NONE_BUTTON
    return { name: `${label(ch[1], Number(ch[2]))} mute`, on: c.mute, press: (d) => {
      const x = channel(d as X32State, ch[1], Number(ch[2]))!
      x.mute = !x.mute
    } }
  }
  const jump = jumpOf(target)
  if (jump) {
    // Jump to Page (QSG p15): opens a screen's tab; lit while it is open
    const { page, tab } = jump
    return { name: `${page === 'mutegrp' ? 'MUTE GRP' : page.toUpperCase()} ${(SCREEN_TABS[page] as readonly string[])[tab]}`, on: s.ui.page === page && s.ui.tab === tab, press: (d) => {
      d.ui.page = page
      d.ui.tab = tab
      d.ui.row = 0
      d.ui.layer = 0
    } }
  }
  const mg = /^mg(\d)$/.exec(target)
  if (mg) {
    const i = Number(mg[1]) - 1
    return { name: `MuteGrp${i + 1}`, on: s.muteGroups[i], press: (d) => void (d.muteGroups[i] = !d.muteGroups[i]) }
  }
  switch (target) {
    case 'mainmute': return { name: 'Main mute', on: s.main.mute, press: (d) => void (d.main.mute = !d.main.mute) }
    case 'talkA': return { name: 'Talk A', on: s.talk.a, press: (d) => void (d.talk.a = !d.talk.a) }
    case 'talkB': return { name: 'Talk B', on: s.talk.b, press: (d) => void (d.talk.b = !d.talk.b) }
    case 'osc': return { name: 'Osc', on: s.osc.on, press: (d) => void (d.osc.on = !d.osc.on) }
    case 'dim': return { name: 'Dim', on: s.monitor.dim, press: (d) => void (d.monitor.dim = !d.monitor.dim) }
    case 'usbplay': return { name: 'USB play', on: false, press: () => {} }
    case 'usbrec': return { name: 'USB rec', on: false, press: () => {} }
  }
  return NONE_BUTTON
}

/** The four knobs of set A/B/C. */
export const assignKnobs = (s: X32State, set: number): AssignKnob[] => s.assign.knobs.slice(set * 4, set * 4 + 4).map((t) => knob(s, t))

/** The eight buttons of set A/B/C. */
export const assignButtons = (s: X32State, set: number): AssignButton[] => s.assign.buttons.slice(set * 8, set * 8 + 8).map((t) => button(s, t))

/** The short name of a target, for the ASSIGN page. */
export const targetLabel = (s: X32State, t: string, isKnob: boolean): string => (t === 'none' ? '—' : (isKnob ? knob(s, t).name : button(s, t).name) || t)

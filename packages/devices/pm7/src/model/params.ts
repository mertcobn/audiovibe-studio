// Every value a knob can turn, by name, for any strip: 'gain', 'pan', 'eq-f-3', 'dyn1-threshold', 'send-12'…
// Ranges and steps: OM p.193-217 and the RIVAGE PM Data List (EQ, DYNAMICS tables).

import type { Draft } from 'immer'
import { dialPos, faderDb, faderY, levelPos, FADER_BOTTOM, FADER_TOP } from '../ui/geo'
import { menuParam } from './menuParams'
import { CHANNELS, GAIN_MAX, GAIN_MIN, dynHome, MATRICES, MIXES, OFF_DB, type Channel, type Pm7State } from './state'
import { hasSends, isChannel, levelOf, sendIndex, setLevel, stripOf } from './strips'

type S = Pm7State | Draft<Pm7State>
export interface Param {
  value: number
  /** Where the value stands, 0…1. */
  pos: number
  /** How a ring shows it: filled from the left, opening from the top, or one bar. */
  ring: 'fill' | 'spread' | 'bar'
  /** Where its knob on the screens points when that is not `pos`. */
  dial?: number
  /** The value `n` detents further (`fine`: a fifth of the step). */
  step: (n: number, fine: boolean) => number
  set: (v: number) => void
  /** The value at a place of its travel, 0…1: `pos` the other way round. */
  at?: (pos: number) => number
  /** What the parameter does when reset (SET DEFAULT). */
  home: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const round = (v: number, d: number) => Number(v.toFixed(d))
const sig = (v: number) => Number(v.toPrecision(3))

/** A level turned by detents along the fader's travel, so it is fine near 0 dB and quick below. */
export function stepLevel(db: number, n: number, fine = false): number {
  const y = clamp(faderY(db) - (n * (FADER_BOTTOM - FADER_TOP)) / (fine ? 800 : 160), FADER_TOP, FADER_BOTTOM)
  return faderDb(y)
}

type Get = () => number
type Set = (v: number) => void
export const lin = (get: Get, set: Set, lo: number, hi: number, by: number, home: number, ring: Param['ring'] = 'fill', small = by / 5): Param => {
  const value = get()
  const digits = Math.max(0, Math.ceil(-Math.log10(small)))
  return { value, home, ring, pos: (value - lo) / (hi - lo), set: (v) => set(clamp(v, lo, hi)), at: (p) => round(lo + p * (hi - lo), digits), step: (n, fine) => clamp(round(value + n * (fine ? small : by), digits), lo, hi) }
}
/** Equal steps of ratio: `per` detents to a doubling. */
export const log = (get: Get, set: Set, lo: number, hi: number, per: number, home: number): Param => {
  const value = get()
  return {
    value, home, ring: 'fill', pos: Math.log(value / lo) / Math.log(hi / lo), set: (v) => set(clamp(v, lo, hi)), at: (p) => sig(lo * (hi / lo) ** p),
    step: (n, fine) => {
      const next = sig(value * 2 ** (n / (fine ? per * 4 : per)))
      // short values round back onto themselves: move at least the last digit
      const last = 10 ** (Math.floor(Math.log10(value)) - 2)
      return clamp(next === value && n ? sig(value + Math.sign(n) * last) : next, lo, hi)
    },
  }
}
export const level = (get: Get, set: Set, home: number): Param => {
  const value = get()
  return { value, home, ring: 'fill', pos: levelPos(value), dial: dialPos(value), set: (v) => set(clamp(v, OFF_DB, 10)), at: (p) => faderDb(FADER_BOTTOM - p * (FADER_BOTTOM - FADER_TOP)), step: (n, fine) => stepLevel(value, n, fine) }
}

/** The highest DIMMER LEVEL of a mute group (Data List p.63), dB. */
export const DIMMER_MAX = -3
export const RATIOS = [1, 1.1, 1.3, 1.5, 1.7, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 20, 1000]
export type DynKey = 'threshold' | 'attack' | 'release' | 'ratio' | 'gain' | 'knee' | 'range' | 'hold' | 'freq' | 'q' | 'keyQ' | 'keyFreq'
/** Parameters of each dynamics type in the order its display pages show them, three to a page; label on the display. */
const COMP: [DynKey, string][] = [['threshold', 'THR'], ['attack', 'ATK'], ['release', 'REL'], ['ratio', 'RATIO'], ['gain', 'GAIN'], ['knee', 'KNEE']]
const GATE: [DynKey, string][] = [['threshold', 'THR'], ['attack', 'ATK'], ['range', 'RANGE'], ['hold', 'HOLD'], ['release', 'DECAY']]
export const DYN_PARAMS: Record<string, [DynKey, string][]> = {
  GATE, DUCKING: GATE, 'LEGACY COMP': COMP, COMP260: COMP, EXPANDER: COMP, 'DE-ESSER': [['threshold', 'THR'], ['freq', 'FREQ'], ['q', 'Q']],
}
/** The knobs of a dynamics type on the screens, left to right, with their names there (OM p.204). */
const COMP_KNOBS: [DynKey, string][] = [['threshold', 'THRESHOLD'], ['ratio', 'RATIO'], ['attack', 'ATTACK'], ['release', 'RELEASE'], ['gain', 'OUTGAIN'], ['knee', 'KNEE']]
const GATE_KNOBS: [DynKey, string][] = [['threshold', 'THRESHOLD'], ['range', 'RANGE'], ['attack', 'ATTACK'], ['hold', 'HOLD'], ['release', 'DECAY']]
export const dynKnobs = (type: string): [DynKey, string][] =>
  type === 'GATE' || type === 'DUCKING' ? GATE_KNOBS : type === 'DE-ESSER' ? [['threshold', 'THRESHOLD'], ['freq', 'FREQUENCY'], ['q', 'Q']] : COMP_KNOBS
/** Abbreviations of the types (OM p.204). */
export const DYN_SHORT: Record<string, string> = { 'LEGACY COMP': 'LC', COMP260: 'C2', GATE: 'GT', 'DE-ESSER': 'DS', EXPANDER: 'EX', DUCKING: 'DK' }
export const dynPages = (type: string) => Math.ceil(DYN_PARAMS[type].length / 3)

function dynParam(d: Pm7State['channels'][number]['dyn'][number], key: DynKey): Param {
  const get = () => d[key]
  const home = dynHome(d.type)[key as 'threshold'] ?? 0
  const set = (v: number) => { d[key] = v }
  const gate = d.type === 'GATE' || d.type === 'DUCKING'
  const c260 = d.type === 'COMP260'
  switch (key) {
    case 'threshold': return lin(get, set, gate ? -72 : -60, 0, 0.5, home, 'fill', 0.1)
    case 'attack': return c260 ? log(get, set, 0.01, 80, 6, home) : lin(get, set, 0, 120, 1, home, 'fill', 1)
    case 'release': return c260 ? log(get, set, 6.2, 999, 6, home) : log(get, set, 3.34, 42700, 6, home)
    case 'hold': return log(get, set, 0.02, 1960, 6, home)
    case 'range': {
      // −∞ below −72 dB
      const p = lin(get, set, -73, 0, 1, home, 'fill', 1)
      return { ...p, pos: clamp(p.pos, 0, 1), set: (v) => set(v < -72 ? OFF_DB : Math.min(0, v)), step: (n) => { const v = clamp((d.range < -72 ? -73 : d.range) + n, -73, 0); return v < -72 ? OFF_DB : v } }
    }
    case 'gain': return lin(get, set, -20, 40, 0.5, 0, 'bar', 0.1)
    case 'knee': return lin(get, set, 0, 5, 1, 2, 'fill', 1)
    case 'keyQ': return log(get, set, 0.1, 10, 8, 0.7)
    case 'keyFreq': return log(get, set, 20, 20000, 24, 12500)
    case 'freq': return log(get, set, 800, 16000, 12, 2000)
    case 'q': return log(get, set, 0.5, 25, 6, 1)
    case 'ratio': {
      const near = RATIOS.reduce((a, r, i) => (Math.abs(r - d.ratio) < Math.abs(RATIOS[a] - d.ratio) ? i : a), 0)
      return { value: d.ratio, home, ring: 'fill', pos: near / (RATIOS.length - 1), set, at: (p) => RATIOS[Math.round(p * (RATIOS.length - 1))], step: (n) => RATIOS[clamp(near + n, 0, RATIOS.length - 1)] }
    }
  }
}

/**
 * A parameter of a strip, undefined when that strip has none (its knob is dark). Works on a state to read and on
 * an immer draft to `set`.
 */
export function param(s: S, id: string, name: string): Param | undefined {
  if (name === 'fader') return id ? level(() => levelOf(s, id).fader, (v) => setLevel(s as Draft<Pm7State>, id, v), 0) : undefined
  const [group, at] = name.split('-')
  if (group === 'dimmer') { const p = level(() => s.muteDimmer[Number(at)], (v) => { s.muteDimmer[Number(at)] = Math.min(DIMMER_MAX, v) }, OFF_DB); return { ...p, step: (n, fine) => Math.min(DIMMER_MAX, p.step(n, fine)) } }
  // the FROM and TO knobs of PARAMETER COPY
  if (group === 'from' || group === 'to') {
    const range = s.ui.copy[at as 'ch' | 'bus']
    const k = group === 'to' ? 1 : 0
    const most = at === 'ch' ? CHANNELS - 1 : MIXES + MATRICES - 1
    return lin(() => range[k], (v) => { range[k] = Math.round(v); range[1 - k] = k ? Math.min(range[0], range[1]) : Math.max(range[0], range[1]) }, 0, most, 1, 0, 'fill', 1)
  }
  if (!id) return menuParam(s, name)
  const x = stripOf(s, id)
  if (!x) return undefined
  const ch = isChannel(x) ? x : undefined
  switch (name) {
    case 'pan': return id.startsWith('mtx') ? undefined : lin(() => x.pan, (v) => { x.pan = v }, -63, 63, 1, 0, 'bar', 1)
    case 'gain': return ch && lin(() => ch.gain, (v) => { ch.gain = v }, GAIN_MIN, GAIN_MAX, 1, GAIN_MIN, 'fill', 1)
    case 'dgain': {
      if (!ch) return undefined
      const p = lin(() => ch.dgain, (v) => { ch.dgain = v }, -96, 24, 0.5, 0, 'bar', 0.1)
      return p
    }
    case 'texture': return ch && lin(() => ch.silk.texture, (v) => { ch.silk.texture = v }, 0, 10, 0.1, 0, 'fill', 0.1)
    case 'delay': {
      const ms = x.delay.ms
      const by = ms < 10 ? 0.1 : ms < 100 ? 1 : 10
      return lin(() => ms, (v) => { x.delay.ms = v }, 0, 1000, by, 0, 'fill', 0.02)
    }
    case 'csr': return 'lcr' in x ? lin(() => (x as Channel).lcr.csr, (v) => { (x as Channel).lcr.csr = v }, 0, 100, 1, 50, 'fill', 1) : undefined
    case 'dout': return ch && level(() => ch.direct.level, (v) => { ch.direct.level = v }, 0)
    case 'hpf': return log(() => x.hpf.freq, (v) => { x.hpf.freq = v }, 20, 2000, 24, 80)
    case 'lpf': return log(() => x.lpf.freq, (v) => { x.lpf.freq = v }, 20, 20000, 24, 16000)
  }
  const [kind, a, b] = name.split('-')
  if (kind === 'eq') {
    const band = x.eq.bands[Number(b) - 1]
    if (!band) return undefined
    if (a === 'g') return lin(() => band.gain, (v) => { band.gain = v }, -18, 18, 0.5, 0, 'bar', 0.1)
    if (a === 'f') return log(() => band.freq, (v) => { band.freq = v }, 20, 20000, 24, 1000)
    // to the right the band widens, as its ring does
    const p = log(() => band.q, (v) => { band.q = v }, 0.1, 16, 8, 1.4)
    return { ...p, ring: 'spread', pos: 1 - p.pos, at: (q) => p.at!(1 - q), step: (n, fine) => p.step(-n, fine) }
  }
  if (kind === 'dyn1' || kind === 'dyn2') {
    const d = x.dyn[kind === 'dyn1' ? 0 : 1]
    return d && DYN_PARAMS[d.type].some(([k]) => k === a) || (d && a.startsWith('key') && d.type !== 'DE-ESSER') ? dynParam(d, a as DynKey) : undefined
  }
  if (kind === 'send') return sendParam(s, id, Number(a))
}

/** Bus pair of a send column: MIX and MATRIX pairs in `buses`. */
export const pairOf = (s: S, id: string, i: number) => (isChannel(stripOf(s, id)) ? i : i + MIXES) >> 1
/** Send `i` of a strip. Into a stereo bus the left knob is the pan, the right one the level (OM p.222); into a FIXED one none. */
export function sendParam(s: S, id: string, i: number): Param | undefined {
  const x = stripOf(s, id)
  if (!hasSends(x) || i < 0 || i >= x.sends.level.length) return undefined
  const pair = pairOf(s, id, i)
  if (s.buses.fixed[pair]) return undefined
  const { level: lv, pan } = x.sends
  if (s.buses.stereo[pair]) {
    if (i % 2 === 0) return lin(() => pan[i >> 1], (v) => { pan[i >> 1] = v }, -63, 63, 1, 0, 'bar', 1)
    return level(() => lv[i], (v) => { lv[i] = lv[i - 1] = v }, 0)
  }
  return level(() => lv[i], (v) => { lv[i] = v }, 0)
}

/** Turn a strip's parameter by detents; false when it has none. */
export function turnParam(d: Draft<Pm7State>, id: string, name: string, n: number, fine = false): boolean {
  const p = param(d, id, name)
  if (!p) return false
  p.set(p.step(n, fine))
  return true
}

/** Channel strip encoder functions (OM p.70, less SURROUND) → parameter, and the start of the name its display has room for. */
export function encoderParam(s: S, id: string, fn: string): string {
  const fixed: Record<string, string> = {
    'PAN/BALANCE': 'pan', 'ANALOG GAIN': 'gain', 'DIGITAL GAIN': 'dgain', 'HPF FREQUENCY': 'hpf', 'LPF FREQUENCY': 'lpf',
    'DYNAMICS1 THRESHOLD': 'dyn1-threshold', 'DYNAMICS2 THRESHOLD': 'dyn2-threshold', DELAY: 'delay', 'SILK TEXTURE': 'texture',
  }
  // ALTERNATE FUNCTION (OM p.371)
  if (s.ui.alt && /^(ANALOG|DIGITAL) GAIN$/.test(fn)) return fn === 'ANALOG GAIN' ? 'dgain' : 'gain'
  if (fixed[fn]) return fixed[fn]
  const bus = fn === 'SELECTED SEND' ? s.ui.sendTo : fn.replace(/^MIX(\d+) SEND$/, 'mix $1').replace(/^MATRIX(\d+) SEND$/, 'mtx $1')
  return `send-${/^(mix|mtx) \d+$/.test(bus) ? sendIndex(s, id, bus) : -1}`
}
/** ENCODER PARAM on an [Fn] key: on / off of what the encoder turns (OM p.355). */
export function toggleParam(d: Draft<Pm7State>, id: string, name: string): void {
  const x = stripOf(d, id)
  if (!x) return
  const flip = (o: { on: boolean }) => { o.on = !o.on }
  if (name === 'hpf') flip(x.hpf)
  else if (name === 'lpf') flip(x.lpf)
  else if (name === 'delay') flip(x.delay)
  else if (name === 'texture' && isChannel(x)) flip(x.silk)
  else if (name.startsWith('dyn')) { const k = x.dyn[name[3] === '1' ? 0 : 1]; if (k) flip(k) }
  else if (name.startsWith('send-') && hasSends(x)) toggleSend(d, id, Number(name.slice(5)), 'on')
}
/** [ON] or [PRE] of a send; both sides of a stereo bus together. */
export function toggleSend(d: Draft<Pm7State>, id: string, i: number, key: 'on' | 'pre'): void {
  const x = stripOf(d, id)
  if (!hasSends(x) || i < 0 || i >= x.sends.on.length) return
  const pair = pairOf(d, id, i)
  if (key === 'pre' && d.buses.fixed[pair]) return
  const col = x.sends[key]
  const v = !col[i]
  if (d.buses.stereo[pair]) col[i - (i % 2)] = col[i - (i % 2) + 1] = v
  else col[i] = v
}
/** GAIN COMPENSATION on or off (OM p.25): on keeps the network's level where the analog gain is now. */
export function toggleGc(d: Draft<Pm7State>, id: string): void {
  const x = stripOf(d, id)
  if (!isChannel(x)) return
  x.gc = !x.gc
  if (x.gc) x.gcGain = x.gain
}

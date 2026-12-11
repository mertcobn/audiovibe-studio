// PREMIUM RACK processors (RM p145-152; parameters RM p273-274 Data List). Each window turns its
// knobs with the multifunction knobs: the numbers ASSIST shows are the knob numbers (RM p146
// screenshots). The processors process the sound in the mixer (audio/premiumDsp.ts, rackProc.ts).

import type { ConsoleState } from './console'
import { formatParam, turnParam, type ParamSpec, type ParamValue } from './effect'
import type { PremiumType } from './rack'
import { deepCopy } from './clone'

export type PremiumParams = Record<string, ParamValue>

export interface PremiumParamDef {
  name: string
  spec: ParamSpec
  /** Initial value. */
  def: ParamValue
  /** Only in STEREO or only in DUAL mounting (Buss Comp 369 LINK, METER, VU; RM p274). */
  mount?: 'STEREO' | 'DUAL'
}

const num = (from: number, to: number, decimals: number, unit: string, log = false, post: string[] = []): ParamSpec => ({
  kind: 'num',
  from,
  to,
  decimals,
  unit,
  log,
  pre: [],
  post,
})
const list = (...values: string[]): ParamSpec => ({ kind: 'list', values })
const ONOFF = list('OFF', 'ON')
const p = (name: string, spec: ParamSpec, def: ParamValue, mount?: 'STEREO' | 'DUAL'): PremiumParamDef => ({ name, spec, def, mount })

/** Boost/cut ratios of the Dynamic EQ: ∞:1 to 1:1.50 (RM p274). TODO(verify) the steps between */
export const DYN_EQ_RATIOS = [
  '∞:1',
  '20.0:1',
  '10.0:1',
  '8.00:1',
  '6.00:1',
  '5.00:1',
  '4.00:1',
  '3.50:1',
  '3.00:1',
  '2.50:1',
  '2.00:1',
  '1.80:1',
  '1.60:1',
  '1.40:1',
  '1.20:1',
  '1.10:1',
  '1.00:1',
  '1:1.05',
  '1:1.10',
  '1:1.15',
  '1:1.20',
  '1:1.25',
  '1:1.30',
  '1:1.35',
  '1:1.40',
  '1:1.45',
  '1:1.50',
]

/** Parameters of a Dynamic EQ band; names carry the band ("1 Q"). */
function dynEqBand(b: 1 | 2, freq: number): PremiumParamDef[] {
  return [
    p(`${b} ON`, ONOFF, 'ON'),
    p(`${b} SC CUE`, ONOFF, 'OFF'),
    p(`${b} SC LISTEN`, ONOFF, 'OFF'),
    p(`${b} TYPE`, list('Low Shelf', 'Bell', 'Hi Shelf'), 'Bell'),
    p(`${b} FREQUENCY`, num(20, 20000, 1, 'Hz', true), freq),
    p(`${b} Q`, num(15, 0.5, 2, '', true), 5),
    p(`${b} THRESHOLD`, num(-80, 10, 1, 'dB'), -30),
    p(`${b} RATIO`, list(...DYN_EQ_RATIOS), '1.00:1'),
    p(`${b} MODE`, list('BELOW', 'ABOVE'), 'ABOVE'),
    p(`${b} ATK/REL`, list('FAST', 'SLOW', 'AUTO'), 'FAST'),
  ]
}

/**
 * Parameters per processor (RM p273-274). Initial values: the Dynamic EQ's are on the RM p150
 * screenshot (Q 5.0, 100 Hz / 5.00 kHz, 1.00:1, -30.0 dB, Bell, FAST, ABOVE); the others are
 * read from the knob positions and lamps of the RM p146-152 screenshots. TODO(verify) every
 * initial value except the Dynamic EQ's.
 */
export const PREMIUM_PARAMS: Record<PremiumType, PremiumParamDef[]> = {
  Portico5033: [
    p('ALL BYPASS', ONOFF, 'OFF'),
    p('TRIM', num(-12, 12, 1, 'dB'), 0),
    p('LF FREQ', num(30, 300, 1, 'Hz', true), 80),
    p('LF GAIN', num(-12, 12, 1, 'dB'), 0),
    p('LMF IN', ONOFF, 'ON'),
    p('LMF Q', num(0.7, 5, 2, ''), 2),
    p('LMF FREQ', num(50, 400, 1, 'Hz', true), 175),
    p('LMF GAIN', num(-12, 12, 1, 'dB'), 0),
    p('MF IN', ONOFF, 'ON'),
    p('MF Q', num(0.7, 5, 2, ''), 2),
    p('MF FREQ', num(330, 2500, 1, 'Hz', true), 850),
    p('MF GAIN', num(-12, 12, 1, 'dB'), 0),
    p('HMF IN', ONOFF, 'ON'),
    p('HMF Q', num(0.7, 5, 2, ''), 2),
    p('HMF FREQ', num(1800, 16000, 1, 'Hz', true), 6000),
    p('HMF GAIN', num(-12, 12, 1, 'dB'), 0),
    p('LF/HF IN', ONOFF, 'ON'),
    p('HF FREQ', num(2500, 25000, 1, 'Hz', true), 12000),
    p('HF GAIN', num(-12, 12, 1, 'dB'), 0),
  ],
  Portico5043: [
    p('IN', ONOFF, 'ON'),
    p('FB', ONOFF, 'ON'),
    p('THRESHOLD', num(-50, 0, 1, 'dB'), -20),
    p('RATIO', num(1.1, 28.9, 2, ':1', true, ['LIMIT']), 2.5),
    p('ATTACK', num(20, 75, 0, 'ms'), 40),
    p('RELEASE', num(100, 2500, 0, 'ms', true), 250),
    p('GAIN', num(-6, 20, 1, 'dB'), 4),
  ],
  U76: [
    p('INPUT', num(-96, 0, 1, 'dB'), -36),
    p('OUTPUT', num(-96, 0, 1, 'dB'), -12),
    p('ATTACK', num(5.5, 0.1, 2, 'ms', true), 1),
    p('RELEASE', num(1100, 56.4, 1, 'ms', true), 250),
    p('RATIO', list('4', '8', '12', '20', 'ALL'), '4'),
    p('METER', list('OFF', '+4', '+8', 'GR'), 'GR'),
  ],
  'Opt-2A': [
    p('GAIN', num(-56, 40, 1, 'dB'), 0),
    p('PEAK REDUCTION', num(-48, 48, 1, 'dB'), 0),
    p('RATIO', num(2, 10, 2, ''), 4),
    // knob positions left to right on the RM p148 screenshot
    p('METER SELECT', list('OUTPUT+10', 'GAIN REDUCTION', 'OUTPUT+4'), 'GAIN REDUCTION'),
  ],
  'EQ-1A': [
    p('IN', ONOFF, 'ON'),
    p('LOW FREQUENCY', list('20', '30', '60', '100'), '20'),
    p('LOW BOOST', num(0, 10, 1, ''), 0),
    p('LOW ATTEN', num(0, 10, 1, ''), 0),
    p('HIGH FREQUENCY', list('3k', '4k', '5k', '8k', '10k', '12k', '16k'), '10k'),
    p('HIGH BOOST', num(0, 10, 1, ''), 0),
    p('BAND WIDTH', num(0, 10, 1, ''), 5),
    p('ATTEN SEL', list('5k', '10k', '20k'), '10k'),
    p('HIGH ATTEN', num(0, 10, 1, ''), 0),
  ],
  'Dynamic EQ': [...dynEqBand(1, 100), ...dynEqBand(2, 5000)],
  'Buss Comp 369': [
    p('INPUT ADJUST', num(-15, 15, 1, 'dB'), 0),
    p('LINK', ONOFF, 'ON', 'STEREO'),
    p('METER', list('IN', 'GR', 'OUT'), 'GR', 'STEREO'),
    p('VU', list('IN', 'OUT'), 'IN', 'DUAL'),
    p('COMP IN', ONOFF, 'ON'),
    p('COMP RATIO', list('1.5:1', '2:1', '3:1', '4:1', '6:1'), '4:1'),
    p('COMP GAIN', num(0, 20, 1, 'dB'), 0),
    p('COMP RECOVERY', list('100ms', '400ms', '800ms', '1500ms', 'a1', 'a2'), 'a1'),
    p('COMP THRESHOLD', num(-40, -5, 0, 'dBFS'), -20),
    p('LIMIT IN', ONOFF, 'ON'),
    p('LIMIT ATTACK', list('FAST', 'SLOW'), 'FAST'),
    p('LIMIT RECOVERY', list('50ms', '100ms', '200ms', '800ms', 'a1', 'a2'), 'a1'),
    p('LIMIT THRESHOLD', num(-16, -5, 0, 'dBFS'), -10),
  ],
}

/**
 * Multifunction knob assignment, eight knobs per group (RM p146-152 screenshots with ASSIST on).
 * Pressing a knob in the window assigns its group (RM p146 4). The Portico5033 has more knobs
 * than eight: its first group is the screenshot's (TRIM, LF, LMF on 1-6); the MF, HMF and HF
 * knobs are taken as a second group in the same order. The Buss Comp 369 leaves knob 2 free on
 * both screenshots. TODO(verify) the Portico5033 second group
 */
export const PREMIUM_KNOBS: Record<PremiumType, (string | null)[][]> = {
  Portico5033: [
    ['TRIM', 'LF FREQ', 'LF GAIN', 'LMF Q', 'LMF GAIN', 'LMF FREQ', null, null],
    ['MF Q', 'MF GAIN', 'MF FREQ', 'HMF Q', 'HMF GAIN', 'HMF FREQ', 'HF FREQ', 'HF GAIN'],
  ],
  Portico5043: [[null, 'THRESHOLD', 'RATIO', 'ATTACK', 'RELEASE', 'GAIN', null, null]],
  U76: [['INPUT', 'ATTACK', 'RELEASE', 'RATIO', null, 'METER', null, 'OUTPUT']],
  'Opt-2A': [['GAIN', null, 'PEAK REDUCTION', null, null, 'RATIO', null, 'METER SELECT']],
  'EQ-1A': [['LOW BOOST', 'LOW FREQUENCY', 'LOW ATTEN', 'BAND WIDTH', 'HIGH BOOST', 'HIGH FREQUENCY', 'HIGH ATTEN', 'ATTEN SEL']],
  'Dynamic EQ': [['1 Q', '1 FREQUENCY', '1 RATIO', '1 THRESHOLD', '2 Q', '2 FREQUENCY', '2 RATIO', '2 THRESHOLD']],
  'Buss Comp 369': [['INPUT ADJUST', null, 'COMP THRESHOLD', 'COMP RECOVERY', 'COMP GAIN', 'COMP RATIO', 'LIMIT THRESHOLD', 'LIMIT RECOVERY']],
}

/** Group and knob (0-7) that turn a parameter, if a multifunction knob does. */
export function knobOf(type: PremiumType, name: string): { group: number; knob: number } | null {
  const groups = PREMIUM_KNOBS[type]
  for (let g = 0; g < groups.length; g++) {
    const k = groups[g].indexOf(name)
    if (k >= 0) return { group: g, knob: k }
  }
  return null
}

export function paramDefs(type: PremiumType, mount: 'DUAL' | 'STEREO'): PremiumParamDef[] {
  return PREMIUM_PARAMS[type].filter((d) => !d.mount || d.mount === mount)
}

export function paramDef(type: PremiumType, name: string): PremiumParamDef | undefined {
  return PREMIUM_PARAMS[type].find((d) => d.name === name)
}

/** A newly mounted processor, and DEFAULT (RM p146 3): every parameter at its initial value. */
export function createPremiumUnit(type: PremiumType | 'BLANK'): PremiumParams {
  if (type === 'BLANK') return {}
  return Object.fromEntries(PREMIUM_PARAMS[type].map((d) => [d.name, d.def]))
}

/** Turn a parameter by detents (fine: while the multifunction knob is held down, RM p146 NOTE). */
export function turnPremium(type: PremiumType, u: PremiumParams, name: string, detents: number, fine: boolean): void {
  const d = paramDef(type, name)
  if (!d) return
  u[name] = turnParam(d.spec, u[name] ?? d.def, detents, fine)
}

/** Press a button or switch: an ON/OFF parameter toggles, a list button sets its value. */
export function pressPremium(type: PremiumType, u: PremiumParams, name: string, value?: string): void {
  const d = paramDef(type, name)
  if (!d || d.spec.kind !== 'list') return
  if (value !== undefined) {
    if (d.spec.values.includes(value)) u[name] = value
    return
  }
  const vals = d.spec.values
  u[name] = vals[(vals.indexOf(String(u[name])) + 1) % vals.length]
}

/**
 * Value text in the multifunction knob access field and under the knobs: ratios as "2.50:1",
 * times over a second in seconds, Q with one decimal from 1.0 up as on the RM p150 screenshot.
 * The Buss Comp 369 thresholds show linked to INPUT ADJUST (RM p151 1): the shown value moves
 * opposite to the input gain while the internal value stays. TODO(verify) the direction
 */
export function formatPremium(type: PremiumType, u: PremiumParams, name: string): string {
  const d = paramDef(type, name)
  if (!d) return ''
  let v = u[name] ?? d.def
  const s = d.spec
  if (typeof v === 'string' || s.kind === 'list') {
    if (type === 'EQ-1A' && /FREQUENCY|ATTEN SEL/.test(name)) return `${v}${String(v).endsWith('k') ? 'Hz' : ' Hz'}`
    if (type === 'U76' && name === 'RATIO') return v === 'ALL' ? 'ALL' : `${v}:1`
    return String(v)
  }
  if (type === 'Buss Comp 369' && name.endsWith('THRESHOLD')) v = v - Number(u['INPUT ADJUST'] ?? 0)
  if (s.unit === ':1') return `${v.toFixed(v >= 10 ? 1 : 2)}:1`
  if (s.unit === 'ms' && v >= 1000) return `${(v / 1000).toFixed(2)}s`
  if (s.unit === 'ms') return `${v.toFixed(s.decimals)}ms`
  if (s.unit === '' && name.endsWith('Q') && type === 'Dynamic EQ') return v.toFixed(v >= 1 ? 1 : 2)
  if (s.unit === 'dBFS') return `${v.toFixed(0)}dBFS`
  return formatParam(s, v)
}

// ---------------------------------------------------------------------------
// Units of a rack
// ---------------------------------------------------------------------------

/** One processor of a rack: unit A (0) or, in DUAL mounting, B (1). */
export interface PremiumRef {
  n: number
  u: 0 | 1
}

/** Window title (RM p146-147 screenshots): "PREMIUM 1" for STEREO, "PREMIUM 1B" for a DUAL unit. */
export function premiumName(c: ConsoleState, r: PremiumRef): string {
  const rack = c.racks.premium[r.n - 1]
  return rack.mount === 'DUAL' ? `PREMIUM ${r.n}${r.u === 0 ? 'A' : 'B'}` : `PREMIUM ${r.n}`
}

/** Every processor unit in rack order (− / + of the window). */
export function premiumUnitList(c: ConsoleState): PremiumRef[] {
  const out: PremiumRef[] = []
  c.racks.premium.forEach((r, i) => {
    if (r.module === 'BLANK') return
    out.push({ n: i + 1, u: 0 })
    if (r.mount === 'DUAL') out.push({ n: i + 1, u: 1 })
  })
  return out
}

export function premiumUnit(c: ConsoleState, r: PremiumRef): PremiumParams {
  return c.racks.premium[r.n - 1].units[r.u]
}

/** Type name line of the rack and window: "U76 St", "Portico5043 Dual" (RM p145-147 screenshots). */
export function premiumTypeLine(type: PremiumType, mount: 'DUAL' | 'STEREO'): string {
  return `${type.replace(/ /g, '')} ${mount === 'STEREO' ? 'St' : 'Dual'}`
}

/** Library item (RM p153): the processor type and its parameters. Item 000 (type null) fits any type. */
export interface PremiumSnapshot {
  type: PremiumType | null
  params: PremiumParams
}

export function snapshotPremium(c: ConsoleState, r: PremiumRef): PremiumSnapshot {
  const rack = c.racks.premium[r.n - 1]
  return { type: rack.module === 'BLANK' ? null : rack.module, params: deepCopy(rack.units[r.u]) }
}

/** An item can go to a processor of its own type; item 000 to any type. TODO(verify) */
export function canRecallPremium(c: ConsoleState, r: PremiumRef, s: PremiumSnapshot): boolean {
  const m = c.racks.premium[r.n - 1].module
  return m !== 'BLANK' && (s.type === null || s.type === m)
}

/** Recall a library item (or PASTE): the parameters, or the initial values for item 000. */
export function recallPremium(c: ConsoleState, r: PremiumRef, s: PremiumSnapshot, title?: string): boolean {
  if (!canRecallPremium(c, r, s)) return false
  const rack = c.racks.premium[r.n - 1]
  if (rack.module === 'BLANK') return false
  rack.units[r.u] = s.type === null ? createPremiumUnit(rack.module) : { ...createPremiumUnit(rack.module), ...deepCopy(s.params) }
  if (title !== undefined) rack.title[r.u] = title
  else if (s.type === null) rack.title[r.u] = rack.module.replace(/ /g, '')
  return true
}

/** DEFAULT (RM p146 3). The title goes back to the type name. */
export function defaultPremium(c: ConsoleState, r: PremiumRef): void {
  const rack = c.racks.premium[r.n - 1]
  if (rack.module === 'BLANK') return
  rack.units[r.u] = createPremiumUnit(rack.module)
  rack.title[r.u] = rack.module.replace(/ /g, '')
}

// ---------------------------------------------------------------------------
// Graphs
// ---------------------------------------------------------------------------

const bell = (f: number, fc: number, gain: number, q: number) => {
  const x = Math.log2(f / fc)
  return gain * Math.exp(-(x * x) * q * q * 0.9)
}
const shelf = (f: number, fc: number, gain: number, low: boolean) => {
  const x = Math.log2(f / fc) * 2.2
  const t = 1 / (1 + Math.exp(low ? x : -x))
  return gain * t
}

/** Approximate Portico5033 response in dB at f (RM p146 8): LF and HF shelves, three bells. */
export function portico5033Response(u: PremiumParams, f: number): number {
  if (u['ALL BYPASS'] === 'ON') return 0
  const n = (k: string) => Number(u[k])
  let db = 0
  if (u['LF/HF IN'] === 'ON') db += shelf(f, n('LF FREQ'), n('LF GAIN'), true) + shelf(f, n('HF FREQ'), n('HF GAIN'), false)
  for (const b of ['LMF', 'MF', 'HMF']) if (u[`${b} IN`] === 'ON') db += bell(f, n(`${b} FREQ`), n(`${b} GAIN`), n(`${b} Q`))
  return db
}

/**
 * Dynamic EQ graph (RM p150 C): the band's EQ at its gain now (`live`, dB, from the mixer: the
 * moving curve), or with SIDECHAIN CUE/LISTEN on, its sidechain filter (LPF, BPF or HPF for Low
 * Shelf, Bell, Hi Shelf).
 */
export function dynEqCurve(u: PremiumParams, band: 1 | 2, f: number, sidechain: boolean, live = 0): number {
  const fc = Number(u[`${band} FREQUENCY`])
  const q = Number(u[`${band} Q`])
  const type = u[`${band} TYPE`]
  if (!sidechain) {
    if (!live) return 0
    const r = f / fc
    // the band's shape: a bell of its Q, or a shelf turning over at FREQUENCY
    if (type === 'Low Shelf') return live / (1 + r * r)
    if (type === 'Hi Shelf') return live / (1 + 1 / (r * r))
    const x = q * (r - 1 / r)
    return live / (1 + x * x)
  }
  const x = Math.log2(f / fc)
  if (type === 'Bell') return -12 * Math.min(1, (x * x * q) / 4)
  if (type === 'Low Shelf') return x > 0 ? Math.max(-24, -12 * x) : 0
  return x < 0 ? Math.max(-24, 12 * x) : 0
}

/** Position of a value on its knob, 0 (fully left) to 1 (fully right). */
export function paramPos(spec: ParamSpec, v: ParamValue): number {
  if (spec.kind === 'list') {
    const n = spec.values.length
    return n <= 1 ? 0 : Math.max(0, spec.values.indexOf(String(v))) / (n - 1)
  }
  if (typeof v === 'string') return spec.post.includes(v) === spec.from <= spec.to ? 1 : 0
  const lo = Math.min(spec.from, spec.to)
  const hi = Math.max(spec.from, spec.to)
  let t = spec.log ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo || 1)
  if (spec.from > spec.to) t = 1 - t
  return Math.max(0, Math.min(1, t))
}

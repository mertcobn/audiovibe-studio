// What is mounted on the PM7 (OM p.246-265): plug-ins on the 384 units of racks a-x, GEQ, PEQ and the Automixer on the 48 of the
// GEQ rack. Only the shape, the factory values and the repair of saved ones: model/rack.ts mounts, assigns and turns them.

import { GEQ_HZ } from '@audiovibe/cl5/dsp/rackDsp'
import { plugDefaults, plugType, type Params, type ParamSpec, type ParamValue, plugParams } from './plugins'

export const RACK_COLS = 16
export const RACK_LETTERS = 'abcdefghijklmnopqrstuvwx'
export const PLUG_UNITS = RACK_LETTERS.length * RACK_COLS
export const GEQ_UNITS = 48
/** GEQ 1A, 1B, 2A … 48B. */
export const GEQ_HALVES = GEQ_UNITS * 2
export const AUTO_GROUPS = 5
export const AUTO_CH = 64
export const TEMPOS = ['OFF', 'TEMPO 1', 'TEMPO 2', 'TEMPO 3', 'TEMPO 4', 'MIDI CLK']

/**
 * A mounted plug-in. A STEREO one (or one with a single version) has one set of parameters and its sides L and R, a DUAL one two of each: A and B.
 * `src`: what each side processes: '' nothing, a bus ('mix 1', 'mtx 2', 'st a l') as a send, or 'ins <0|1> <0-3> <strip>', a block of an INSERT.
 * `key`: what the EXT of a KEY IN hears (a strip's name).
 */
export interface PlugUnit { type: string; version: string; title: string[]; params: Params[]; bypass: boolean[]; safe: boolean[]; src: string[]; tempo: string; bpm: number; key: string }
export interface PeqBand { freq: number; gain: number; q: number; bypass: boolean }
export interface Peq { type: string; bands: PeqBand[]; lowShelf: boolean; highShelf: boolean; notch: { on: boolean; q: number; freq: number }[] }
export type GeqType = '31BandGEQ' | 'Flex15GEQ' | '8BandPEQ'
/** A GEQ or PEQ. `link`: goes along with the other of its pair. */
export interface GeqUnit { type: GeqType; on: boolean; safe: boolean; src: string; gain: number[]; limit: number; link: boolean; peq: Peq | null }
export type AutoMode = 'man' | 'auto' | 'mute'
export interface AutoCh { src: string; safe: boolean; group: number; override: boolean; mode: AutoMode; preset: AutoMode; weight: number }
export interface Automix { size: 0 | 32 | 64; meter: string; ch: AutoCh[]; override: boolean[]; mute: boolean[] }
/** OUTBOARD in a block of an INSERT (OM p.206-210): the blocks of L and R (or of a channel) and the input ports they come back on. Out they go as
 * 'iout <0|1> <0-3> <strip>', a source of the output ports. */
export interface Board { src: string[]; in: string[] }
/** `units` by the unit they start at (0 = a1, 16 = b1), `geq` by half (0 = GEQ 1A). `safeAlloc`: SAFE PLUG-IN/GEQ ALLOCATION. `range`: first rack the inserts are put in. */
export interface RackState { units: Record<string, PlugUnit>; geq: Record<string, GeqUnit>; auto: Automix; boards: Record<string, Board>; safeAlloc: boolean; range: number; tempo: number[] }

export const GEQ_TYPES: GeqType[] = ['31BandGEQ', 'Flex15GEQ', '8BandPEQ']
/** Halves a GEQ takes (OM p.249: a whole of the 48, or one of its two). */
export const geqSize = (type: string) => (type === '31BandGEQ' ? 2 : 1)
export const GEQ_LIMITS = [15, 12, 6, -24]
export const FLEX_BANDS = 15

const times = <T,>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i))
// the PEQ window's picture (OM p.254)
export const createPeq = (): Peq => ({
  type: 'PRECISE', bands: [80, 160, 315, 630, 1250, 2500, 5000, 10000].map((freq) => ({ freq, gain: 0, q: 4, bypass: false })), lowShelf: false, highShelf: false,
  notch: [50, 100, 200, 400].map((freq) => ({ on: false, q: 10, freq })),
})
export const createGeq = (type: GeqType): GeqUnit => ({ type, on: true, safe: false, src: '', gain: type === '8BandPEQ' ? [] : GEQ_HZ.map(() => 0), limit: 15, link: false, peq: type === '8BandPEQ' ? createPeq() : null })
export const createAutoCh = (): AutoCh => ({ src: '', safe: false, group: 0, override: false, mode: 'auto', preset: 'auto', weight: 0 })
export const createAuto = (size: Automix['size'] = 0): Automix => ({ size, meter: 'gain', ch: times(size, createAutoCh), override: times(AUTO_GROUPS, () => false), mute: times(AUTO_GROUPS, () => false) })
export function createPlug(type: string, version: string): PlugUnit {
  const t = plugType(type)!
  const sides = version === 'DUAL' ? 2 : 1
  return { type, version, title: times(sides, () => type), params: times(sides, () => plugDefaults(t, version)), bypass: times(sides, () => false), safe: [false, false], src: ['', ''], tempo: 'OFF', bpm: 120, key: '' }
}
export const createRack = (): RackState => ({ units: {}, geq: {}, auto: createAuto(), boards: {}, safeAlloc: false, range: 12, tempo: [120, 120, 120, 120] })

// ---- repair

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v !== null && typeof v === 'object' ? (v as Raw) : {})
const bool = (v: unknown, or = false) => (typeof v === 'boolean' ? v : or)
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or)
const pick = <T extends string>(v: unknown, from: readonly T[], or: T) => (from.includes(v as T) ? (v as T) : or)
export const SRC = /^(ins [01] [0-3] )?(ch|mix|mtx) \d{1,3}$|^(ins [01] [0-3] )?(st|mon|cue|ph) [ab] [lrc]$/
const source = (v: unknown) => (typeof v === 'string' && SRC.test(v) ? v : '')

/** A value the knob can stand at. */
export function fitsSpec(spec: ParamSpec, v: unknown): v is ParamValue {
  if (spec.kind === 'list') return spec.values.includes(v as string)
  if (typeof v === 'string') return spec.pre.includes(v) || spec.post.includes(v)
  return typeof v === 'number' && v >= Math.min(spec.from, spec.to) && v <= Math.max(spec.from, spec.to)
}
export function repairPlug(raw: unknown): PlugUnit | null {
  const r = obj(raw)
  const t = plugType(String(r.type))
  if (!t || t.off) return null
  const u = createPlug(t.name, t.versions ? pick(r.version, ['STEREO', 'DUAL'], 'STEREO') : '')
  const at = (k: string, i: number) => (Array.isArray(r[k]) ? (r[k] as unknown[])[i] : undefined)
  u.params.forEach((p, i) => { const from = obj(at('params', i)); for (const d of plugParams(t, u.version)) if (fitsSpec(d.spec, from[d.name])) p[d.name] = from[d.name] as ParamValue })
  u.title = u.title.map((n, i) => (typeof at('title', i) === 'string' ? String(at('title', i)).slice(0, 16) : n))
  u.bypass = u.bypass.map((_, i) => bool(at('bypass', i)))
  u.safe = u.safe.map((_, i) => bool(at('safe', i)))
  u.src = u.src.map((_, i) => source(at('src', i)))
  u.tempo = pick(r.tempo, TEMPOS, 'OFF')
  u.bpm = num(r.bpm, 20, 300, 120)
  u.key = typeof r.key === 'string' && !r.key.startsWith('ins') ? source(r.key) : ''
  return u
}
export function repairGeq(raw: unknown): GeqUnit | null {
  const r = obj(raw)
  if (!GEQ_TYPES.includes(r.type as GeqType)) return null
  const u = createGeq(r.type as GeqType)
  const limit = GEQ_LIMITS.includes(r.limit as number) ? (r.limit as number) : 15
  const p = obj(r.peq)
  const list = (v: unknown, i: number) => obj(Array.isArray(v) ? v[i] : undefined)
  return {
    ...u, on: bool(r.on, true), safe: bool(r.safe), link: bool(r.link), src: source(r.src), limit,
    gain: u.gain.map((_, i) => num(Array.isArray(r.gain) ? r.gain[i] : 0, limit < 0 ? limit : -limit, limit < 0 ? 0 : limit, 0)),
    peq: u.peq && {
      type: pick(p.type, ['PRECISE', 'AGGRESSIVE', 'SMOOTH', 'LEGACY'], 'PRECISE'), lowShelf: bool(p.lowShelf), highShelf: bool(p.highShelf),
      bands: u.peq.bands.map((b, i) => { const x = list(p.bands, i); return { freq: num(x.freq, 20, 20000, b.freq), gain: num(x.gain, -18, 18, 0), q: num(x.q, 0.1, 16, b.q), bypass: bool(x.bypass) } }),
      notch: u.peq.notch.map((b, i) => { const x = list(p.notch, i); return { on: bool(x.on), q: num(x.q, 0.1, 63, b.q), freq: num(x.freq, 20, 20000, b.freq) } }),
    },
  }
}
/** A saved rack as far as it can be mounted: nothing over the end of a row or over another, each source once. */
export function repairRack(raw: unknown): RackState {
  const r = obj(raw)
  const out = createRack()
  const used = new Set<string>()
  const own = (src: string) => { if (!src.startsWith('ins ')) return src; if (used.has(src)) return ''; used.add(src); return src }
  let free = 0
  for (const [k, v] of Object.entries(obj(r.units)).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const at = Number(k)
    const u = repairPlug(v)
    if (!u || !Number.isInteger(at) || at < free || at >= PLUG_UNITS || (at % RACK_COLS) + plugType(u.type)!.size > RACK_COLS) continue
    out.units[at] = { ...u, src: u.src.map(own) }
    free = at + plugType(u.type)!.size
  }
  const a = obj(r.auto)
  const size = a.size === 32 || a.size === 64 ? a.size : 0
  const auto = createAuto(size)
  const mode = (v: unknown) => pick(v, ['man', 'auto', 'mute'], 'auto')
  out.auto = {
    ...auto, meter: pick(a.meter, ['gain', 'input', 'output'], 'gain'),
    ch: auto.ch.map((_, i) => { const x = obj(Array.isArray(a.ch) ? a.ch[i] : undefined); return { src: own(source(x.src)), safe: bool(x.safe), group: Math.round(num(x.group, 0, AUTO_GROUPS - 1, 0)), override: bool(x.override), mode: mode(x.mode), preset: mode(x.preset), weight: num(x.weight, -100, 15, 0) } }),
    override: auto.override.map((_, i) => bool(Array.isArray(a.override) ? a.override[i] : false)), mute: auto.mute.map((_, i) => bool(Array.isArray(a.mute) ? a.mute[i] : false)),
  }
  free = size
  for (const [k, v] of Object.entries(obj(r.geq)).sort((x, y) => Number(x[0]) - Number(y[0]))) {
    const at = Number(k)
    const u = repairGeq(v)
    if (!u || !Number.isInteger(at) || at < free || at % geqSize(u.type) || at + geqSize(u.type) > GEQ_HALVES) continue
    out.geq[at] = { ...u, src: own(u.src) }
    free = at + geqSize(u.type)
  }
  for (const [k, v] of Object.entries(obj(r.boards))) {
    const x = obj(v)
    const at = (list: unknown, i: number) => (Array.isArray(list) ? (list as unknown[])[i] : undefined)
    const src = [0, 1].map((i) => own(source(at(x.src, i)))).map((y) => (y.startsWith('ins ') ? y : ''))
    if (/^\d+$/.test(k) && src[0]) out.boards[k] = { src, in: [0, 1].map((i) => { const p = at(x.in, i); return typeof p === 'string' && /^(OMNI|AES|DANTE|RPIO) \d+$/.test(p) ? p : '' }) }
  }
  out.safeAlloc = bool(r.safeAlloc)
  out.range = Math.round(num(r.range, 0, RACK_LETTERS.length - 1, 12))
  out.tempo = out.tempo.map((_, i) => num(Array.isArray(r.tempo) ? r.tempo[i] : undefined, 20, 300, 120))
  return out
}

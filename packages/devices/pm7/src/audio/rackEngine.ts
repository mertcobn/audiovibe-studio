// The racks of the PM7 in the mixer worklet: every mounted plug-in, GEQ, PEQ and Automixer channel that is patched, and where
// it is patched. A unit between two points that the mixer reaches together (an INSERT of one strip, or the same place of both
// sides of a pair) works at once; a send effect, or one whose two sides lie apart, hands over its output one quantum (2.7 ms) later.
//
// Pure code without side effects: the worklet runs it.

import type { Biquad } from '@audiovibe/cl5/dsp/eqDsp'
import { FilterStage } from '@audiovibe/cl5/dsp/eqDsp'
import type { FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { makePremium, type PremiumProc } from '@audiovibe/cl5/dsp/premiumDsp'
import { isFxSettings, makeEffectUnit, needsNewUnit, type EffectUnit, type RackEffectSettings } from '@audiovibe/cl5/dsp/rackEffect'
import { DynEq4, makeOwnFx, makeOwnProc, Mbc4 } from './plugDsp'

const Q = 128
type Params = Record<string, number | string>
export type UnitProc =
  /** A plug-in, or one side of a DUAL one. `own`: of plugDsp.ts; `mono`: it listens to L alone; `link`: L and R go down alike; `mix`: MIX BAL 0…1, 0 while it is bypassed. */
  | { kind: 'plug'; type: string; own: boolean; mono: boolean; link: boolean; mix: number; fx?: RackEffectSettings; proc?: Params }
  | { kind: 'eq'; on: boolean; biquads: Biquad[] }
  | { kind: 'auto'; group: number; mode: 'man' | 'auto' | 'mute'; weight: number; mute: boolean }
  /** OUTBOARD: out over an output port, back from an input port. */
  | { kind: 'board' }

/** Hosts of an insert: the nodes, then the rows of VIRTUAL (monitor and cue). */
export interface RackWires {
  /** Host, point (0 PRE FILTER … 4 PRE FADER, 5 POST ON; of a row 0), place in its chain, unit, side. */
  inserts: [number, number, number, string, number][]
  /** Unit, side, node: a bus into a plug-in. */
  sends: [string, number, number][]
  /** Channel, unit, side: a plug-in on a channel's input. */
  returns: [number, string, number][]
  /** Row, unit, side: CUE of a plug-in. */
  cues: [number, string, number][]
  /** Unit, node: what its KEY IN EXT hears. */
  keys: [string, number][]
  /** Jack, unit, side: an OUTBOARD on an output port. */
  outs: [number, string, number][]
}
export const NO_WIRES: RackWires = { inserts: [], sends: [], returns: [], cues: [], keys: [], outs: [] }
/** Peaks into and out of L and R (linear), gain reduction of every compressor (dB ≤ 0), and what the graph of a multiband one moves. */
/** Of the DYNAMIC EQ: what its bands hear, over their thresholds. The proc does not report it, so it is read from its bands. */
const keyLevels = (x: unknown): number[] => ((x as { type?: string; b?: { env?: number; thr: number }[] } | null)?.b ?? []).flatMap((b) => (typeof b.env === 'number' ? [b.env > 1e-9 ? 20 * Math.log10(b.env) - b.thr : -100] : []))

export interface UnitMeter { io: [number, number, number, number]; gr: number[]; x: number[][] }

const zero = new Float32Array(Q)
const buffer = () => new Float32Array(Q)
function top(b: Float32Array): number {
  let p = 0
  for (let i = 0; i < Q; i++) { const a = b[i] < 0 ? -b[i] : b[i]; if (a > p) p = a }
  return p
}

/** What the channels of the Automixer share: their weighted power, 90 dB down at least. */
const FLOOR = 1e-9
class AutoBus {
  power = new Float64Array(64)
  group = new Int8Array(64).fill(-1)
  /** Quantum it last ran in auto. */
  seen = new Float64Array(64).fill(-9)
  now = 0
  share(ch: number): number {
    let sum = 0
    for (let k = 0; k < 64; k++) if (this.group[k] === this.group[ch] && this.seen[k] >= this.now - 4) sum += this.power[k] + FLOOR
    return sum > 0 ? Math.sqrt((this.power[ch] + FLOOR) / sum) : 1
  }
}

const HOLD = 4
class Unit {
  p: UnitProc | null = null
  inp = [buffer(), buffer()]
  out = [buffer(), buffer()]
  /** Sound in `out`. */
  live = false
  key: Float32Array | null = null
  io: [number, number, number, number] = [0, 0, 0, 0]
  /** What CUE of its key or bands sends to CUE A. */
  heard: Float32Array | null = null
  /** Of an OUTBOARD: what it sends, and what comes back this quantum. */
  sent = [buffer(), buffer()]
  back = [buffer(), buffer()]
  private fx: EffectUnit | FxBase | null = null
  private was: RackEffectSettings | null = null
  private proc: (PremiumProc | null)[] = [null, null]
  /** Key of a DynamicEQ on CUE: a second one that listens to it. */
  private ear: (PremiumProc | null)[] = [null, null]
  private name = ''
  private mix = 0
  private eq: FilterStage | null = null
  private env = 0
  private g = 1
  private quiet = 1e9
  private abs = buffer()
  private mid = buffer()
  private wet = [buffer(), buffer()]
  private earBuf = buffer()
  private readonly fs: number
  private readonly bus: AutoBus
  private readonly ch: number
  constructor(id: string, fs: number, bus: AutoBus) { this.fs = fs; this.bus = bus; this.ch = Number(id.slice(1)) }

  set(p: UnitProc): void {
    const old = this.p
    this.p = p
    if (p.kind === 'eq') {
      this.eq ??= new FilterStage(31)
      this.eq.set(p.on ? p.biquads : [], 1, !old)
    }
    if (p.kind !== 'plug') return
    if (p.type !== this.name) { this.fx = null; this.proc = [null, null]; this.ear = [null, null]; this.name = p.type; this.mix = p.mix }
    if (p.fx) {
      if (!this.fx || (!p.own && this.was && needsNewUnit(this.was, p.fx))) {
        if (p.own && isFxSettings(p.fx)) { this.fx = makeOwnFx(p.type, this.fs); (this.fx as FxBase | null)?.configure(p.fx) }
        else this.fx = makeEffectUnit(p.fx, this.fs)
      } else (this.fx as EffectUnit).configure(p.fx)
      this.was = p.fx
    }
    if (!p.proc) return
    const listen = Object.keys(p.proc).filter((n) => n.endsWith('SC CUE') && p.proc![n] === 'ON')
    for (const k of [0, 1]) {
      this.proc[k] ??= p.own ? makeOwnProc(p.type, this.fs) : makePremium(p.type, this.fs)
      this.proc[k]?.configure(Object.fromEntries(Object.entries(p.proc).map(([n, v]) => [n, n.endsWith('SC CUE') ? 'OFF' : v])))
      if (!listen.length) this.ear[k] = null
      else {
        this.ear[k] ??= makePremium(p.type, this.fs)
        this.ear[k]?.configure({ ...p.proc, ...Object.fromEntries(listen.map((n) => [n.replace('CUE', 'LISTEN'), 'ON'])) })
      }
    }
  }
  get ringing(): boolean {
    if (this.eq?.ringing) return true
    if (this.p?.kind === 'board') return top(this.back[0]) > 0 || top(this.back[1]) > 0
    if (this.fx) return this.fx.active
    return this.p !== null && this.p.kind !== 'eq' && this.quiet * Q < 0.3 * this.fs
  }

  /** From L and R to `out`; a side that is not patched is null. */
  run(l: Float32Array | null, r: Float32Array | null): void {
    const p = this.p
    const [a, b] = [l ?? zero, r ?? zero]
    const pk = [l ? top(a) : 0, r ? top(b) : 0]
    if (pk[0] || pk[1]) this.quiet = 0
    else this.quiet++
    for (const k of [0, 1]) this.io[k] = Math.max(this.io[k], pk[k])
    this.live = this.quiet < HOLD || this.ringing
    if (!p || !this.live) { this.out[0].fill(0); this.out[1].fill(0); this.heard = null; return }
    if (p.kind === 'board') { this.sent[0].set(a); this.sent[1].set(b); this.back.forEach((x, k) => this.out[k].set(x)) }
    else if (p.kind === 'eq') this.eq!.process(a, this.out[0], Q)
    else if (p.kind === 'auto') this.auto(p, a)
    else this.plug(p, a, b, l !== null, r !== null)
    for (const k of [0, 1]) this.io[2 + k] = Math.max(this.io[2 + k], (k ? r : l) || p.kind === 'plug' ? top(this.out[k]) : 0)
  }
  private auto(p: UnitProc & { kind: 'auto' }, x: Float32Array): void {
    const [o, bus, ch] = [this.out[0], this.bus, this.ch]
    let e = 0
    for (let i = 0; i < Q; i++) e += x[i] * x[i]
    this.env += (e / Q - this.env) * (1 - Math.exp(-Q / (0.03 * this.fs)))
    let to = 1
    if (p.mute || p.mode === 'mute') to = 0
    if (p.mode === 'auto') {
      bus.power[ch] = this.env * 10 ** (p.weight / 10)
      bus.group[ch] = p.group
      bus.seen[ch] = bus.now
      if (!p.mute) to = bus.share(ch)
    } else bus.seen[ch] = -9
    // the group's MUTE fades out in half a second (OM p.260)
    const c = 1 - Math.exp(-1 / ((p.mute ? 0.12 : 0.005) * this.fs))
    for (let i = 0; i < Q; i++) { this.g += (to - this.g) * c; o[i] = x[i] * this.g }
    if (!to && this.g < 1e-6) this.g = 0
  }
  private plug(p: UnitProc & { kind: 'plug' }, a: Float32Array, b: Float32Array, hasL: boolean, hasR: boolean): void {
    const wet = this.wet
    this.heard = null
    if (this.fx) this.fx.process(a, p.mono ? a : b, wet[0], wet[1], Q, this.quiet > 0)
    else {
      const link = p.link && hasL && hasR
      if (link) for (let i = 0; i < Q; i++) { this.abs[i] = Math.max(Math.abs(a[i]), Math.abs(b[i])); this.mid[i] = (a[i] + b[i]) / 2 }
      for (const k of [0, 1]) {
        const x = k ? b : a
        const q = this.proc[k]
        if (!(k ? hasR : hasL)) { wet[k].fill(0); continue }
        if (!q) { wet[k].set(x); continue }
        q.setLink(link ? this.abs : null, link ? this.mid : null)
        if (q instanceof DynEq4) q.key = this.key
        q.process(x, wet[k], Q)
        if (this.heard) continue
        const ear = this.ear[k]
        if (ear) ear.process(x, (this.heard = this.earBuf), Q)
        else if (q instanceof DynEq4 || q instanceof Mbc4) this.heard = q.heard
      }
    }
    const step = (p.mix - this.mix) / Q
    for (const k of [0, 1]) {
      const x = k && !p.mono ? b : a
      const [o, w] = [this.out[k], wet[k]]
      for (let i = 0; i < Q; i++) {
        const m = this.mix + step * i
        const v = x[i] * (1 - m) + w[i] * m
        // a send that feeds itself cannot run away
        o[i] = v > 8 ? 8 : v < -8 ? -8 : v === v ? v : 0
      }
    }
    this.mix = p.mix
  }
  meter(): UnitMeter {
    const p = this.p
    const io = this.io
    this.io = [0, 0, 0, 0]
    if (p?.kind === 'auto') return { io, gr: [this.live ? this.g : 1], x: [] }
    if (p?.kind !== 'plug') return { io, gr: [], x: [] }
    if (this.fx) return { io, gr: this.fx.takeGr(), x: [] }
    const q = this.proc
    return { io, gr: q.map((x) => x?.takeGr() ?? 0), x: q.map((x) => (x instanceof DynEq4 ? [...x.gains(), ...x.overs()] : x instanceof Mbc4 ? x.takeBands() : [...(x?.bandGains() ?? []), ...keyLevels(x)])) }
  }
}

/** One step of an INSERT: a unit and the hosts of its sides, −1 none. */
interface Job { unit: Unit; host: [number, number]; late: boolean }
export interface Host { buf: Float32Array; live: boolean }

export class RackEngine {
  private units = new Map<string, Unit>()
  private w = NO_WIRES
  /** By host family and point: what runs there, in order. */
  private jobs = new Map<number, Job[]>()
  private lateUnits: Unit[] = []
  private hosts = new Set<number>()
  private points = new Set<number>()
  private auto = new AutoBus()
  private readonly fs: number
  private readonly channels: number
  constructor(fs: number, channels: number) { this.fs = fs; this.channels = channels }
  /** Channels are worked out together, buses and rows in pairs. */
  private family(host: number): number { return host < this.channels ? 0 : 1 + ((host - this.channels) >> 1) }
  /** Strips with an insert at PRE FILTER or POST ON. */
  has(host: number, point: number): boolean { return this.points.has(host * 8 + point) }

  setUnits(list: [string, UnitProc | null][]): void {
    for (const [id, p] of list) {
      if (!p) { this.units.delete(id); continue }
      let u = this.units.get(id)
      if (!u || (u.p && u.p.kind !== p.kind)) this.units.set(id, (u = new Unit(id, this.fs, this.auto)))
      u.set(p)
    }
    this.wire(this.w)
  }
  wire(w: RackWires): void {
    this.w = w
    this.jobs.clear()
    this.hosts = new Set(w.inserts.map((x) => x[0]))
    this.points = new Set(w.inserts.map((x) => x[0] * 8 + x[1]))
    const sides = new Map<string, [number, number, number, number][]>()
    for (const [host, point, order, id, side] of w.inserts) sides.set(id, [...(sides.get(id) ?? []), [host, point, order, side]])
    const sent = new Set(w.sends.map((x) => x[0]))
    const late = new Set<Unit>()
    const list: [number, number, Job][] = []
    for (const [id, at] of sides) {
      const unit = this.units.get(id)
      if (!unit) continue
      const [x, y] = at
      const together = !sent.has(id) && (at.length === 1 || (x[1] === y[1] && x[2] === y[2] && this.family(x[0]) === this.family(y[0])))
      if (together) {
        const host: [number, number] = [-1, -1]
        for (const s of at) host[s[3]] = s[0]
        list.push([this.family(x[0]) * 8 + x[1], x[2], { unit, host, late: false }])
        continue
      }
      // the sides of a STEREO one lie apart
      late.add(unit)
      for (const s of at) { const host: [number, number] = [-1, -1]; host[s[3]] = s[0]; list.push([this.family(s[0]) * 8 + s[1], s[2], { unit, host, late: true }]) }
    }
    for (const [id] of w.sends) { const u = this.units.get(id); if (u) late.add(u) }
    this.lateUnits = [...late]
    for (const [k, , job] of list.sort((a, b) => a[1] - b[1])) this.jobs.set(k, [...(this.jobs.get(k) ?? []), job])
  }
  /** Which strips must run though nothing comes in: an insert still rings, or the other side of its pair plays. */
  wake(host: (i: number) => Host, first: number): void {
    const f = this.family(first)
    for (const [k, jobs] of this.jobs) if (k >> 3 === f) for (const j of jobs) {
      const on = j.unit.ringing || j.host.some((h) => h >= 0 && host(h).live)
      if (on) for (const h of j.host) if (h >= 0 && !host(h).live) { host(h).buf.fill(0); host(h).live = true }
    }
  }
  /** The inserts of one family at one point. `level`: of POST ON, what the fader leaves (the signal here is before it). */
  insert(host: (i: number) => Host, first: number, point: number, level?: (i: number) => number): void {
    if (!this.hosts.size) return
    const jobs = this.jobs.get(this.family(first) * 8 + point)
    if (!jobs) return
    const bufs = new Set<number>()
    if (level) {
      for (const j of jobs) for (const h of j.host) if (h >= 0) bufs.add(h)
      for (const h of bufs) { const g = level(h); const b = host(h).buf; if (g > 1e-4) for (let i = 0; i < Q; i++) b[i] *= g; else b.fill(0) }
    }
    for (const j of jobs) {
      const x = j.host.map((h) => (h >= 0 && host(h).live ? host(h).buf : null))
      if (j.late) {
        j.host.forEach((h, k) => {
          const b = x[k]
          if (h < 0 || !b) return
          for (let i = 0; i < Q; i++) j.unit.inp[k][i] += b[i]
          b.set(j.unit.out[k])
        })
        continue
      }
      if (!x[0] && !x[1]) continue
      j.unit.run(x[0], x[1])
      x.forEach((b, k) => { if (b) b.set(j.unit.out[k]) })
    }
    if (level) for (const h of bufs) { const g = level(h); const b = host(h).buf; if (g > 1e-4) for (let i = 0; i < Q; i++) b[i] /= g }
  }
  /** At the start of a quantum: what comes back to the OUTBOARDs, from the feeds of their input ports. */
  outboards(feeds: Map<string, number[]>, input: (i: number) => Float32Array | undefined): void {
    for (const [id, u] of this.units) if (u.p?.kind === 'board') for (const k of [0, 1]) {
      u.sent[k].fill(0)
      u.back[k].fill(0)
      for (const i of feeds.get(`${id} ${k}`) ?? []) { const x = input(i); if (x) for (let j = 0; j < Q; j++) u.back[k][j] += x[j] }
    }
  }
  /** What a unit plays, for a place that is no channel. */
  side(id: string, side: number): Float32Array | undefined { const u = this.units.get(id); return u?.live ? u.out[side] : undefined }
  /** What an OUTBOARD sends to its output port. */
  outboard(id: string, side: number): Float32Array | undefined { return this.units.get(id)?.sent[side] }
  /** At the start of a quantum: the plug-ins that play into channels. */
  returns(put: (ch: number, x: Float32Array) => void): void {
    this.auto.now++
    for (const [ch, id, side] of this.w.returns) { const u = this.units.get(id); if (u?.live) put(ch, u.out[side]) }
  }
  /** After the buses: what they send, through the units that wait for it. */
  sends(node: (i: number) => Host, level: (i: number) => [number, number]): void {
    for (const [id, n] of this.w.keys) { const u = this.units.get(id); if (u) u.key = node(n).live ? node(n).buf : null }
    for (const [id, side, n] of this.w.sends) {
      const u = this.units.get(id)
      if (!u || !node(n).live) continue
      const [g0, g1] = level(n)
      const b = node(n).buf
      for (let i = 0; i < Q; i++) u.inp[side][i] += b[i] * (g0 + ((g1 - g0) * i) / Q)
    }
    for (const u of this.lateUnits) {
      u.run(u.inp[0], u.inp[1])
      u.inp[0].fill(0)
      u.inp[1].fill(0)
    }
  }
  /** CUE of plug-ins, and their keys on CUE A (`keyRows`). */
  cues(put: (row: number, x: Float32Array) => void, keyRows: number[]): void {
    for (const [row, id, side] of this.w.cues) { const u = this.units.get(id); if (u?.live) put(row, u.out[side]) }
    for (const u of this.units.values()) if (u.heard && u.live) for (const r of keyRows) put(r, u.heard)
  }
  meters(): Record<string, UnitMeter> {
    return Object.fromEntries([...this.units].map(([id, u]) => [id, u.meter()]))
  }
}

// AudioWorklet: the console's mixing engine (OM p63 Block Diagram).
//
// Columns: the node inputs (the source tracks, then the console sources), the reverb sound of each
// EFFECT rack (L, R), then two columns per processing node: every input channel and every bus
// (model/consoleSources.ts, model/nodeGraph.ts). Every signal is a row of linear gains over the
// columns, kept sparse: only the columns a row uses are summed.
//
// Nodes run in the order the model gives: a node sums its row, runs its HPF stage (input channels)
// into its PRE EQ column and its ATT + 4-band EQ stage (eqDsp.ts) into its POST EQ column. The
// buses are the last `buses` nodes: their output stage (signalPath.ts outputStage: insert, LEVEL,
// BAL, [ON]) is measured at PRE EQ, PRE FADER and POST ON.
// Taps are further mixes, measured: the output jacks of the I/O device (outputPorts.ts), the CUE
// and MONITOR signals (monitorPath.ts), the rack ports and what the computer's speakers play. The
// taps named by `play` are played: play[0..1] on output 0 L/R (full range), play[2..3] on output 1
// L/R (the stage subs, low-passed in engine.ts).
//
// Reverbs (reverbDsp.ts, model/reverb.ts): each EFFECT rack with a reverb gets its input as one
// more row and makes a stereo reverb sound, read by the nodes and taps of the next render quantum
// (128 samples, 3 ms later). A node read before it runs (a loop: an effect return fed back into its
// own effect, RM p138 NOTE) gives its last quantum: a loop with a delay, as on the real console,
// never a hang.
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { makeEffectUnit, needsNewUnit, type EffectUnit, type RackEffectSettings } from './rackEffect'
import { FilterStage, type Biquad, type EqDesign } from './eqDsp'
import { Dynamics, KEY_SELF_EQ, KEY_SELF_PRE, type DynSettings } from './dynDsp'
import { AutomixBus, RackSide, type RackSideSettings } from './rackDsp'
import { DelayLine, MAX_TAP_COLS } from './delayDsp'
import { Click, ClockFault, LatePackets, RACK_INSERT_MS } from './glitchDsp'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
export interface MixOptions {
  /** Node inputs: the source tracks, then the console sources. */
  inputs: number
  /** Reverb racks; each adds an L and an R column after the node inputs. */
  reverbs: number
  /** Processing nodes (input channels, then buses); each adds a PRE EQ and a POST EQ column after the reverbs. */
  nodes: number
  /** The last `buses` nodes are the buses, metered at their output stage. */
  buses: number
  /** Rack slots (model/rackProc.ts RACK_SLOTS); each adds an L and an R column after the reverbs. */
  racks?: number
}

/** An insert of a node through a rack unit (model/rackProc.ts ChannelInsert). */
export interface InsertRef {
  slot: number
  side: 0 | 1
  /** Before the EQ (PRE EQ), else after the dynamics. */
  pre: boolean
  /** A return from these mixer inputs (what plays into an OMNI IN jack or a DANTE port) instead of a rack unit: it replaces the signal; none: silence. */
  cols?: number[]
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: MixOptions }) => AudioWorkletProcessor): void
declare const sampleRate: number

/** Output stage gains of a bus: PRE EQ, PRE FADER, POST ON (signalPath.ts OutputStage). */
export type StageGains = [number, number, number]

/** A sparse row: column, gain, column, gain … Columns not listed are 0. */
export type SparseRow = number[]

export type ToMixWorklet =
  /** rows[node]: the input row of each node; order: the running order of the nodes. */
  | { t: 'nodes'; rows: SparseRow[]; order: number[] }
  /** The HPF and EQ filters of each node (eqDsp.ts designEq), or null to keep a node's. */
  | { t: 'eq'; designs: (EqDesign | null)[] }
  /**
   * The dynamics of each node, after its EQ (dynDsp.ts; null: keep a node's): per processor its
   * settings (null: off) and KEY IN (a column, KEY_SELF_PRE or KEY_SELF_EQ).
   */
  | { t: 'dyn'; nodes: ({ dyn: (DynSettings | null)[]; keys: number[] } | null)[] }
  | { t: 'stages'; stages: StageGains[] }
  /** taps[tap]: each tap's row; their count may change. play: the taps on output 0 L/R, output 1 L/R, the channels of output 2 (the lines to the other console), then of output 3 (the Rio output stage). */
  | { t: 'taps'; taps: SparseRow[]; play: number[] }
  /** Per rack: its reverb settings and input row, or null for none. */
  /** The effect of each EFFECT rack (rackEffect.ts): settings, input row (L, or the mono input) and R row of a stereo-in effect. */
  | { t: 'reverbs'; reverbs: RackEffectMsg[] }
  /**
   * Rack units that process (rackDsp.ts): per slot its L and R settings (null: the unit passes; a
   * null slot keeps its settings), and per slot the input row of L and R from its patch.
   */
  | { t: 'racks'; settings: ([RackSideSettings | null, RackSideSettings | null] | null)[]; rows?: [SparseRow, SparseRow][] }
  /** The inserts of each node through rack units, in order. */
  | { t: 'inserts'; nodes: InsertRef[][] }
  /** The signal the real time analyzer reads (rta.ts), or null to stop. */
  | { t: 'rta'; src: RtaTap | null }
  /**
   * Delays in ms (0: none): each node's INPUT DELAY, after its dynamics and inserts (just before the
   * fader, RM p119), and each tap's (OUTPUT PORT and MONITOR DELAY, RM p56, p105). Tap t below
   * MAX_TAP_COLS is also column cols + t, which later taps can read.
   */
  | { t: 'delays'; nodes: number[]; taps: number[] }
  /** A filter on some taps (KEY IN CUE with its KEY IN FILTER, RM p62): null takes it off. */
  | { t: 'tapFilter'; taps: number[]; biquad: Biquad | null }
  /** The head amp PAD of these inputs switched: a short click on each (RM p29 NOTE). */
  | { t: 'click'; inputs: number[] }
  /** The master word clock changed; not ok: no valid clock (RM p219). */
  | { t: 'clock'; ok: boolean }
  /**
   * The mixer inputs that come over the Dante network, its LATENCY (ms) and word length (BIT); down: no
   * audio (the network module restarts); late: packets come after the latency time and are lost.
   */
  | { t: 'dante'; inputs: number[]; ms: number; bit: 24 | 32; down: boolean; late: boolean }

/**
 * What the RTA reads: the average of some nodes, each after its EQ (post) or after its HPF, times bus
 * `stage`'s POST ON gain (-1: none); or the average of some taps (CUE L/R, a rack port).
 */
export type RtaTap = { nodes: { node: number; post: boolean; stage: number }[] } | { taps: number[] }

/** Samples per RTA block (rta.ts RTA_SIZE) and between two blocks. */
const RTA_N = 4096
const RTA_HOP = 2048

/**
 * peaks[bus] = peak amplitude at PRE EQ, PRE FADER and POST ON since the last report;
 * taps[tap] = peak amplitude of each tap; nodes[2k], nodes[2k + 1] = peak of node k's PRE EQ and POST EQ.
 */
export type FromMixWorklet =
  /** gr[2k + d]: lowest gain of node k's dynamics processor d (1 = none); eqOut[k]: peak after node k's EQ, before its dynamics. */
  | { t: 'peak'; peaks: StageGains[]; taps: number[]; nodes: number[]; gr: number[]; eqOut: number[]; racks: number[]; dynEq?: number[]; fxGr?: number[][] }
  | { t: 'rta'; samples: Float32Array }

/** Longest delay: INPUT DELAY and OUTPUT PORT DELAY 1000 ms (RM p299), MONITOR DELAY 1000 ms; together 2000 ms. */
const MAX_DELAY_S = 2

/** Meter updates per second (as the Rio inputs). */
const METER_RATE = 30

/** Render quanta for a tone change: the old reverb fades out while the new one fades in (about 90 ms). */
const TONE_FADE = 32

/** Half the way to the target per render quantum; lands on it exactly, so a closed path is silent. */
function glide(from: number, target: number): number {
  const to = from + (target - from) * 0.5
  return Math.abs(target - to) < 1e-5 ? target : to
}

/** A gain the mixer can use: a broken number becomes 0. */
function safe(g: number): number {
  return Number.isFinite(g) ? g : 0
}

/**
 * A row of gains over the columns. Gains glide to their targets (glide()), linear inside a render
 * quantum: no clicks. Only the active columns (a current or target gain not 0) are visited.
 */
export class GainRow {
  private cur: Float32Array
  private target: Float32Array
  private active: Int32Array
  private on: Uint8Array
  private n = 0

  constructor(cols: number) {
    this.cur = new Float32Array(cols)
    this.target = new Float32Array(cols)
    this.active = new Int32Array(cols)
    this.on = new Uint8Array(cols)
  }

  set(row: SparseRow): void {
    for (let k = 0; k < this.n; k++) this.target[this.active[k]] = 0
    for (let k = 0; k + 1 < row.length; k += 2) {
      const c = row[k]
      if (!(c >= 0 && c < this.cur.length)) continue
      const g = safe(row[k + 1])
      this.target[c] = g
      if (g !== 0 && !this.on[c]) {
        this.on[c] = 1
        this.active[this.n++] = c
      }
    }
  }

  /** True if no column is in use. */
  get empty(): boolean {
    return this.n === 0
  }

  /** sum += row · src over `frames`; false if nothing was added. Advances the glide. */
  mix(src: (Float32Array | null)[], sum: Float32Array, frames: number): boolean {
    let any = false
    let k = 0
    while (k < this.n) {
      const c = this.active[k]
      const from = this.cur[c]
      const to = glide(from, this.target[c])
      this.cur[c] = to
      if (from === 0 && to === 0) {
        // no longer used: drop the column
        this.on[c] = 0
        this.active[k] = this.active[--this.n]
        continue
      }
      k++
      const s = src[c]
      if (!s) continue
      any = true
      if (from === to) for (let i = 0; i < frames; i++) sum[i] += s[i] * to
      else {
        const step = (to - from) / frames
        for (let i = 0; i < frames; i++) sum[i] += s[i] * (from + step * i)
      }
    }
    return any
  }
}

/** One processing node: an input channel or a bus. */
class Node {
  row: GainRow
  hpf = new FilterStage()
  eq = new FilterStage()
  pre = new Float32Array(128)
  post = new Float32Array(128)
  /** False while the node is silent: its columns read as silence. */
  live = false
  /** A design is set: the first one jumps in, later ones glide. */
  designed = false
  /** Dynamics after the EQ, made when first switched on; keys: their KEY IN. */
  dyn: Dynamics[] = []
  keys: number[] = []
  /** Any processor on. */
  dynOn = false
  /** The signal after the EQ, before the dynamics (a key, the EQ OUT meter). */
  eqOut = new Float32Array(128)
  /** Inserts through rack units (InsertRef); eqIn: the signal into the EQ when one is PRE EQ. */
  inserts: InsertRef[] = []
  /** The delay of each insert through a rack (RACK_INSERT_MS), made when first used. */
  insDelay: DelayLine[] = []
  eqIn = new Float32Array(128)
  /** INPUT DELAY, made when first set. */
  delay: DelayLine | null = null
  constructor(cols: number) {
    this.row = new GainRow(cols)
  }
}

/** One rack slot's units in the mixer: L (unit A) and R (unit B), each with its patch input. */
class RackSlot {
  sides: [RackSide, RackSide]
  rows: [GainRow, GainRow]
  input = new Float32Array(128)
  /** STEREO premium: the R input, and the pair's link signals (louder level, mid). */
  inputR = new Float32Array(128)
  linkAbs = new Float32Array(128)
  linkMid = new Float32Array(128)
  /** The output of the last render quantum: the slot's source columns. */
  out: [Float32Array, Float32Array] = [new Float32Array(128), new Float32Array(128)]
  live: [boolean, boolean] = [false, false]
  constructor(cols: number, bus: AutomixBus) {
    this.sides = [new RackSide(sampleRate, bus), new RackSide(sampleRate, bus)]
    this.rows = [new GainRow(cols), new GainRow(cols)]
  }
}

export type RackEffectMsg = { settings: RackEffectSettings; row: SparseRow; rowR?: SparseRow } | null

/** One EFFECT rack's effect (a reverb or another type) in the mixer. */
class RackReverb {
  dsp: EffectUnit | null = null
  /** A type or tone change: the old effect rings out while the new one fades in (crossfade, no gap). */
  old: EffectUnit | null = null
  settings: RackEffectSettings | null = null
  /** Crossfade position, 0 → 1; 1 when no change is going on. */
  fade = 1
  row: GainRow
  /** The R input of a stereo-in effect (empty: the effect hears `row` on both sides). */
  rowR: GainRow
  stereo = false
  input = new Float32Array(128)
  inputR = new Float32Array(128)
  /** The effect sound of the last render quantum: the source columns L and R. */
  outL = new Float32Array(128)
  outR = new Float32Array(128)
  oldL = new Float32Array(128)
  oldR = new Float32Array(128)
  /** False while outL/outR are all zero: the columns are skipped. */
  live = false
  constructor(cols: number) {
    this.row = new GainRow(cols)
    this.rowR = new GainRow(cols)
  }
}

const peakOf = (x: Float32Array, frames: number, pk: number) => {
  for (let n = 0; n < frames; n++) {
    const a = x[n] < 0 ? -x[n] : x[n]
    if (a > pk) pk = a
  }
  return pk
}

class ConsoleMixProcessor extends AudioWorkletProcessor {
  private inputs: number
  private cols: number
  private reverbs: RackReverb[]
  /** The Automixer's shared levels (rackDsp.ts). */
  private automix = new AutomixBus()
  private racks: RackSlot[]
  private rackBase: number
  private nodes: Node[]
  private order: number[]
  private firstBus: number
  private buses: number
  /** Source of each column for this render quantum (null: silent). */
  private src: (Float32Array | null)[]
  /** Current and target output stage gains, [bus * 3 + point]. */
  private stage: Float32Array
  private stageTarget: Float32Array
  private peak: Float32Array
  private nodePeak: Float32Array
  private eqPeak: Float32Array
  private sincePeak = 0
  /** Per input: its head amp PAD click, made when first heard. */
  private clicks: ({ click: Click; out: Float32Array } | undefined)[] = []
  /** Made at the first change of the word clock. */
  private clock: ClockFault | null = null
  /** The Dante network: per input its delay line and sound, made when first heard. */
  private dante: { inputs: number[]; samples: number; bit: number; down: boolean; late: boolean } | null = null
  private danteIn: ({ line: DelayLine; out: Float32Array } | undefined)[] = []
  private packets: LatePackets | null = null
  private rta: RtaTap | null = null
  private rtaBuf = new Float32Array(RTA_N)
  private rtaPos = 0
  private rtaSince = 0
  private taps: GainRow[] = []
  private tapPeak = new Float32Array(0)
  private tapSum = new Float32Array(128)
  private play: number[] = []
  /** Per tap: its delay (made when first set) and delayed output, the tap's column. */
  private tapDelay: (DelayLine | null)[] = []
  private tapFilter: (FilterStage | null)[] = []
  private tapOut: (Float32Array | null)[] = []

  constructor(options: { processorOptions: MixOptions }) {
    super()
    const o = options.processorOptions
    this.inputs = o.inputs
    const nodes = o.nodes ?? 0
    this.buses = Math.min(o.buses ?? 0, nodes)
    this.firstBus = nodes - this.buses
    this.cols = o.inputs + 2 * (o.reverbs ?? 0) + 2 * (o.racks ?? 0) + 2 * nodes
    this.reverbs = Array.from({ length: o.reverbs ?? 0 }, () => new RackReverb(this.cols))
    this.rackBase = o.inputs + 2 * (o.reverbs ?? 0)
    this.racks = Array.from({ length: o.racks ?? 0 }, () => new RackSlot(this.cols, this.automix))
    this.nodes = Array.from({ length: nodes }, () => new Node(this.cols))
    this.order = this.nodes.map((_, k) => k)
    this.src = new Array(this.cols + MAX_TAP_COLS).fill(null)
    this.stage = new Float32Array(this.buses * 3)
    this.stageTarget = new Float32Array(this.buses * 3)
    this.peak = new Float32Array(this.buses * 3)
    this.nodePeak = new Float32Array(nodes * 2)
    this.eqPeak = new Float32Array(nodes)
    this.port.onmessage = (e: MessageEvent<ToMixWorklet>) => {
      const m = e.data
      if (m.t === 'nodes') this.setNodes(m.rows, m.order)
      else if (m.t === 'eq') this.setEq(m.designs)
      else if (m.t === 'dyn') this.setDyn(m.nodes)
      else if (m.t === 'racks') this.setRacks(m.settings, m.rows)
      else if (m.t === 'inserts')
        m.nodes.forEach((list, k) => {
          if (!this.nodes[k]) return
          this.nodes[k].inserts = (list ?? []).filter((x) => (Array.isArray(x.cols) && x.cols.every((c) => Number.isInteger(c) && c >= 0 && c < this.cols)) || (this.racks[x.slot] && (x.side === 0 || x.side === 1)))
          this.nodes[k].inserts.forEach((x, i) => {
            if (x.cols) return
            const d = (this.nodes[k].insDelay[i] ??= new DelayLine(Math.ceil(sampleRate / 100)))
            d.set((RACK_INSERT_MS / 1000) * sampleRate)
          })
        })
      else if (m.t === 'click') m.inputs.forEach((i) => {
        if (i >= 0 && i < this.inputs) (this.clicks[i] ??= { click: new Click(sampleRate), out: new Float32Array(128) }).click.trigger()
      })
      else if (m.t === 'clock') (this.clock ??= new ClockFault(sampleRate)).set(m.ok)
      else if (m.t === 'dante') {
        const samples = (safe(m.ms) / 1000) * sampleRate
        this.dante = { inputs: m.inputs.filter((i) => i >= 0 && i < this.inputs), samples, bit: m.bit, down: m.down, late: m.late }
        this.danteIn.forEach((d) => d?.line.set(samples))
      }
      else if (m.t === 'stages') m.stages.forEach((s, b) => b < this.buses && s.forEach((g, p) => (this.stageTarget[b * 3 + p] = safe(g))))
      else if (m.t === 'reverbs') this.setReverbs(m.reverbs)
      else if (m.t === 'delays') this.setDelays(m.nodes, m.taps)
      else if (m.t === 'tapFilter') {
        this.tapFilter = []
        if (m.biquad) for (const t of m.taps) {
          const f = new FilterStage(1)
          f.set([m.biquad], 1, true)
          this.tapFilter[t] = f
        }
      }
      else if (m.t === 'rta') {
        this.rta = m.src
        this.rtaBuf.fill(0)
        this.rtaSince = 0
      }
      else {
        this.setTaps(m.taps)
        this.play = m.play
      }
    }
  }

  /** Column of node k's PRE EQ (POST EQ is the next one). */
  private nodeColumn(k: number): number {
    return this.cols - 2 * this.nodes.length + 2 * k
  }

  private setNodes(rows: SparseRow[], order: number[]) {
    this.nodes.forEach((n, k) => n.row.set(rows[k] ?? []))
    // a valid order holds every node once; otherwise keep the node order
    const seen = new Uint8Array(this.nodes.length)
    let ok = order.length === this.nodes.length
    for (const k of order) {
      if (!(k >= 0 && k < this.nodes.length) || seen[k]) ok = false
      else seen[k] = 1
    }
    this.order = ok ? order.slice() : this.nodes.map((_, k) => k)
  }

  private setEq(designs: (EqDesign | null)[]) {
    designs.forEach((d, k) => {
      const n = this.nodes[k]
      if (!d || !n) return
      // a silent node takes its new filters at once; a sounding one glides to them
      const jump = !n.designed || !n.live
      n.hpf.set(d.hpf, 1, jump)
      n.eq.set(d.bands, d.gain, jump)
      n.designed = true
    })
  }

  private setDyn(list: ({ dyn: (DynSettings | null)[]; keys: number[] } | null)[]) {
    list.forEach((e, k) => {
      const n = this.nodes[k]
      if (!e || !n) return
      e.dyn.forEach((s, d) => {
        if (!s && !n.dyn[d]) return
        ;(n.dyn[d] ??= new Dynamics(sampleRate)).set(s)
      })
      n.keys = e.keys.map((c) => (Number.isInteger(c) && c < this.cols ? c : KEY_SELF_EQ))
      n.dynOn = n.dyn.some((p) => p?.active)
    })
  }

  private setRacks(settings: ([RackSideSettings | null, RackSideSettings | null] | null)[], rows?: [SparseRow, SparseRow][]) {
    this.racks.forEach((r, k) => {
      // a null slot keeps its settings
      settings[k]?.forEach((x, side) => r.sides[side].set(x))
      if (!rows) return
      r.rows[0].set(rows[k]?.[0] ?? [])
      r.rows[1].set(rows[k]?.[1] ?? [])
    })
  }

  /** The node's inserts at one point (PRE EQ or after the dynamics), in place. */
  private runInserts(n: Node, pre: boolean, x: Float32Array, frames: number) {
    for (let k = 0; k < n.inserts.length; k++) {
      const ins = n.inserts[k]
      if (ins.pre !== pre) continue
      if (!ins.cols) {
        n.insDelay[k]?.process(x, frames)
        this.racks[ins.slot].sides[ins.side].process(x, x, frames)
        continue
      }
      x.fill(0, 0, frames)
      for (const c of ins.cols) {
        const ret = this.src[c]
        if (ret) for (let i = 0; i < frames; i++) x[i] += ret[i]
      }
    }
  }

  /** Every rack unit fed by its patch: sums its input, makes the output the next quantum reads. */
  private runRacks(frames: number) {
    for (const r of this.racks) {
      if (this.runLinked(r, frames)) continue
      for (const side of [0, 1] as const) {
        const unit = r.sides[side]
        // an idle unit, or one only used as an insert (it runs inside its node), is not run here
        if (!unit.active || r.rows[side].empty) {
          r.live[side] = false
          continue
        }
        if (r.input.length !== frames) r.input = new Float32Array(frames)
        if (r.out[side].length !== frames) r.out[side] = new Float32Array(frames)
        const input = r.input
        input.fill(0)
        const any = r.rows[side].mix(this.src, input, frames)
        if (!any && !unit.ringing) {
          if (r.live[side]) r.out[side].fill(0)
          r.live[side] = false
          continue
        }
        unit.process(input, r.out[side], frames)
        r.live[side] = true
      }
    }
  }

  /**
   * A STEREO premium unit fed on both sides (RM p145): L and R are summed first, then both sides run
   * with the louder side's level as their detector (linked). False: not such a slot.
   */
  private runLinked(r: RackSlot, frames: number): boolean {
    const [a, b] = r.sides
    if (!a.stereo || !b.stereo || r.rows[0].empty || r.rows[1].empty) {
      a.setLink(null, null)
      b.setLink(null, null)
      return false
    }
    if (r.input.length !== frames) r.input = new Float32Array(frames)
    if (r.inputR.length !== frames) r.inputR = new Float32Array(frames)
    if (r.linkAbs.length !== frames) {
      r.linkAbs = new Float32Array(frames)
      r.linkMid = new Float32Array(frames)
    }
    for (const side of [0, 1] as const) if (r.out[side].length !== frames) r.out[side] = new Float32Array(frames)
    r.input.fill(0)
    r.inputR.fill(0)
    const anyL = r.rows[0].mix(this.src, r.input, frames)
    const anyR = r.rows[1].mix(this.src, r.inputR, frames)
    const any = anyL || anyR
    if (!any && !a.ringing && !b.ringing) {
      for (const side of [0, 1] as const) {
        if (r.live[side]) r.out[side].fill(0)
        r.live[side] = false
      }
      return true
    }
    const L = r.input
    const R = r.inputR
    for (let i = 0; i < frames; i++) {
      const l = L[i] < 0 ? -L[i] : L[i]
      const rr = R[i] < 0 ? -R[i] : R[i]
      r.linkAbs[i] = l > rr ? l : rr
      r.linkMid[i] = (L[i] + R[i]) * 0.5
    }
    a.setLink(r.linkAbs, r.linkMid)
    b.setLink(r.linkAbs, r.linkMid)
    a.process(L, r.out[0], frames)
    b.process(R, r.out[1], frames)
    r.live[0] = r.live[1] = true
    return true
  }

  private setReverbs(list: RackEffectMsg[]) {
    this.reverbs.forEach((r, k) => {
      const e = list[k] ?? null
      r.row.set(e ? e.row : [])
      r.rowR.set(e?.rowR ?? [])
      r.stereo = !!e?.rowR
      if (!e) return
      const s = e.settings
      const now = r.settings
      if (now && JSON.stringify(s) === JSON.stringify(now)) return
      if (!r.dsp || !now || needsNewUnit(now, s)) {
        // the old effect keeps ringing, the new one starts from silence and fades in
        const unit = makeEffectUnit(s, sampleRate)
        if (!unit) return
        r.old = r.dsp && now ? r.dsp : null
        r.dsp = unit
        r.fade = r.old ? 0 : 1
      } else r.dsp.configure(s) // same type (and reverb tone and size): the knobs change in place
      r.settings = s
    })
  }

  private setTaps(taps: SparseRow[]) {
    if (taps.length !== this.taps.length) {
      // keep the glide of the taps that stay
      this.taps = Array.from({ length: taps.length }, (_, t) => this.taps[t] ?? new GainRow(this.cols + MAX_TAP_COLS))
      this.tapPeak = new Float32Array(taps.length)
    }
    taps.forEach((row, t) => this.taps[t].set(row))
  }

  private setDelays(nodes: number[], taps: number[]) {
    const samples = (ms: number) => (Number.isFinite(ms) && ms > 0 ? (ms / 1000) * sampleRate : 0)
    const max = Math.ceil(MAX_DELAY_S * sampleRate)
    const short = Math.ceil(0.01 * sampleRate)
    this.nodes.forEach((n, k) => {
      const d = samples(nodes[k] ?? 0)
      if (d > 0 && !n.delay) n.delay = new DelayLine(max)
      n.delay?.set(d)
    })
    for (let t = 0; t < Math.max(taps.length, this.tapDelay.length); t++) {
      const d = samples(taps[t] ?? 0)
      // a short line is enough for the network's latency, a long one for a port's own delay
      if (d > (this.tapDelay[t]?.max ?? 0)) this.tapDelay[t] = new DelayLine(d <= short ? short : max)
      this.tapDelay[t]?.set(d)
    }
  }

  /** Every node in order: sum, HPF → PRE EQ, ATT + EQ → POST EQ. */
  private runNodes(frames: number) {
    for (const k of this.order) {
      const n = this.nodes[k]
      if (n.pre.length !== frames) {
        n.pre = new Float32Array(frames)
        n.post = new Float32Array(frames)
        n.eqOut = new Float32Array(frames)
        n.eqIn = new Float32Array(frames)
      }
      const col = this.nodeColumn(k)
      const pre = n.pre
      pre.fill(0)
      const any = n.row.mix(this.src, pre, frames)
      if (!any && !n.hpf.ringing && !n.eq.ringing && !n.delay?.ringing) {
        if (n.live) {
          n.hpf.reset()
          n.eq.reset()
        }
        n.live = false
        this.src[col] = null
        this.src[col + 1] = null
        continue
      }
      n.live = true
      n.hpf.process(pre, pre, frames)
      if (n.inserts.length && n.inserts.some((x) => x.pre)) {
        // INSERT at PRE EQ: the return feeds the EQ; PRE EQ sends and outs read before it
        n.eqIn.set(pre.subarray(0, frames))
        this.runInserts(n, true, n.eqIn, frames)
        n.eq.process(n.eqIn, n.post, frames)
      } else n.eq.process(pre, n.post, frames)
      if (n.dynOn) this.runDyn(n, k, frames)
      if (n.inserts.length) this.runInserts(n, false, n.post, frames)
      if (n.delay && (n.delay.samples > 0 || n.delay.ringing)) n.delay.process(n.post, frames)
      this.src[col] = pre
      this.src[col + 1] = n.post
      this.nodePeak[2 * k] = peakOf(pre, frames, this.nodePeak[2 * k])
      this.nodePeak[2 * k + 1] = peakOf(n.post, frames, this.nodePeak[2 * k + 1])
    }
  }

  /** The node's dynamics in order, on its POST EQ signal; the EQ output is kept for keys and meters. */
  private runDyn(n: Node, k: number, frames: number) {
    n.eqOut.set(n.post.subarray(0, frames))
    this.eqPeak[k] = peakOf(n.eqOut, frames, this.eqPeak[k])
    for (let d = 0; d < n.dyn.length; d++) {
      const p = n.dyn[d]
      if (!p?.active) continue
      const c = n.keys[d] ?? KEY_SELF_EQ
      const key = c === KEY_SELF_PRE ? n.pre : c === KEY_SELF_EQ ? n.eqOut : c >= 0 ? this.src[c] : null
      p.process(n.post, key, n.post, frames)
    }
  }

  /** The output stage meters of every bus: PRE EQ on the node's PRE EQ, PRE FADER and POST ON after its EQ. */
  private meterBuses(frames: number) {
    for (let b = 0; b < this.buses; b++) {
      const n = this.nodes[this.firstBus + b]
      for (let p = 0; p < 3; p++) {
        const k = b * 3 + p
        const from = this.stage[k]
        const to = glide(from, this.stageTarget[k])
        this.stage[k] = to
        if (!n.live) continue
        const x = p === 0 ? n.pre : n.post
        const step = (to - from) / frames
        let pk = this.peak[k]
        for (let i = 0; i < frames; i++) {
          const v = x[i] * (from + step * i)
          const a = v < 0 ? -v : v
          if (a > pk) pk = a
        }
        this.peak[k] = pk
      }
    }
  }

  /** Sums every tap and keeps its peak; the play taps go to outputs 0 and 1. */
  private measureTaps(frames: number, outputs: Float32Array[][]) {
    if (this.tapSum.length !== frames) this.tapSum = new Float32Array(frames)
    const sum = this.tapSum
    const noise = this.clock?.tick(frames) ?? null
    for (let t = 0; t < this.taps.length; t++) {
      const row = this.taps[t]
      const dl = this.tapDelay[t]
      // a tap that has had a delay keeps its column (0 ms: the signal itself)
      const delayed = dl !== null && dl !== undefined
      if (t < MAX_TAP_COLS) this.src[this.cols + t] = null
      if (row.empty && !delayed) continue
      sum.fill(0)
      if (!row.mix(this.src, sum, frames) && !delayed) continue
      const tf = this.tapFilter[t]
      if (tf) tf.process(sum, sum, frames)
      if (delayed) {
        dl.process(sum, frames)
        if (t < MAX_TAP_COLS) {
          let o = this.tapOut[t]
          if (!o || o.length !== frames) o = this.tapOut[t] = new Float32Array(frames)
          o.set(sum.subarray(0, frames))
          this.src[this.cols + t] = o
        }
      }
      const k = this.play.indexOf(t)
      if (k >= 0 && noise) for (let i = 0; i < frames; i++) sum[i] += noise[i]
      // play: outputs 0 and 1 L/R, the lines to the other console (output 2), then the Rio output stage (output 3)
      const lines = outputs[2]?.length ?? 0
      if (k >= 0) (k < 4 ? outputs[k >> 1]?.[k & 1] : k < 4 + lines ? outputs[2]?.[k - 4] : outputs[3]?.[k - 4 - lines])?.set(sum)
      const r = this.rta
      if (r && 'taps' in r && r.taps.includes(t)) this.rtaAdd(sum, frames, 1 / r.taps.length)
      this.tapPeak[t] = peakOf(sum, frames, this.tapPeak[t])
    }
  }

  /** The inputs that come over Dante: LATENCY, the word length, a restarting module, lost packets. */
  private runDante(frames: number) {
    const d = this.dante
    if (!d) return
    const gain = d.late ? (this.packets ??= new LatePackets(sampleRate)).tick(frames) : null
    for (const i of d.inputs) {
      const x = this.src[i]
      let e = this.danteIn[i]
      if (!x && !e?.line.ringing) continue
      if (!e) {
        e = this.danteIn[i] = { line: new DelayLine(Math.ceil(0.01 * sampleRate)), out: new Float32Array(frames) }
        e.line.set(d.samples)
      }
      if (e.out.length !== frames) e.out = new Float32Array(frames)
      const out = e.out
      if (x && !d.down) out.set(x)
      else out.fill(0)
      e.line.process(out, frames)
      if (d.bit === 24) for (let k = 0; k < frames; k++) out[k] = Math.round(out[k] * 8388608) / 8388608
      if (gain) for (let k = 0; k < frames; k++) out[k] *= gain[k]
      this.src[i] = out
    }
  }

  /** Every rack effect: sums its input from the columns, then makes the sound the next quantum reads. */
  private runReverbs(frames: number) {
    for (const r of this.reverbs) {
      if (r.input.length !== frames) {
        r.input = new Float32Array(frames)
        r.inputR = new Float32Array(frames)
        r.outL = new Float32Array(frames)
        r.outR = new Float32Array(frames)
        r.oldL = new Float32Array(frames)
        r.oldR = new Float32Array(frames)
      }
      const input = r.input
      input.fill(0)
      let any = r.row.mix(this.src, input, frames)
      let inR = input
      if (r.stereo) {
        inR = r.inputR
        inR.fill(0)
        if (r.rowR.mix(this.src, inR, frames)) any = true
      }
      if (any) {
        any = false
        for (let n = 0; n < frames && !any; n++) if (input[n] !== 0 || inR[n] !== 0) any = true
      }
      const dsp = r.dsp
      if (!r.settings || !dsp) {
        r.live = false
        continue
      }
      const wasActive = dsp.active
      dsp.process(input, inR, r.outL, r.outR, frames, !any)
      if (r.fade < 1 && r.old) {
        // crossfade, linear inside the quantum: new × fade + old × (1 − fade)
        r.old.process(input, inR, r.oldL, r.oldR, frames, !any)
        const from = r.fade
        // the new effect is silent until its pre-delay and first echoes: the old one stays until then
        let started = from > 0
        for (let n = 0; n < frames && !started; n++) if (r.outL[n] !== 0 || r.outR[n] !== 0) started = true
        // nothing comes in and the new one is quiet: no wait for a start that cannot come
        if (!started && !any && !dsp.active) started = true
        const to = started ? Math.min(1, from + 1 / TONE_FADE) : from
        const step = (to - from) / frames
        for (let n = 0; n < frames; n++) {
          const g = from + step * n
          r.outL[n] = r.outL[n] * g + r.oldL[n] * (1 - g)
          r.outR[n] = r.outR[n] * g + r.oldR[n] * (1 - g)
        }
        r.fade = to
        if (to === 1) r.old = null
        r.live = true
        continue
      }
      r.live = any || wasActive || dsp.active
    }
  }

  /** Adds a quantum of the analysed signal at the ring's current place (cleared at the start of the quantum). */
  private rtaAdd(x: Float32Array, frames: number, gain: number) {
    const b = this.rtaBuf
    for (let i = 0; i < frames; i++) b[(this.rtaPos + i) % RTA_N] += x[i] * gain
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const frames = outputs[0][0].length
    this.automix.tick(frames)
    // Sources: the node inputs, then the reverb sound of the last quantum; node columns keep their
    // last quantum until their node runs
    for (let i = 0; i < this.inputs; i++) this.src[i] = inputs[i]?.[0] ?? null
    this.clicks.forEach((c, i) => {
      if (!c?.click.running) return
      if (c.out.length !== frames) c.out = new Float32Array(frames)
      const x = this.src[i]
      if (x) c.out.set(x)
      else c.out.fill(0)
      c.click.add(c.out, frames)
      this.src[i] = c.out
    })
    this.runDante(frames)
    this.reverbs.forEach((r, k) => {
      this.src[this.inputs + 2 * k] = r.live ? r.outL : null
      this.src[this.inputs + 2 * k + 1] = r.live ? r.outR : null
    })
    this.racks.forEach((r, k) => {
      this.src[this.rackBase + 2 * k] = r.live[0] ? r.out[0] : null
      this.src[this.rackBase + 2 * k + 1] = r.live[1] ? r.out[1] : null
    })
    if (this.rta) for (let i = 0; i < frames; i++) this.rtaBuf[(this.rtaPos + i) % RTA_N] = 0
    this.runNodes(frames)
    this.meterBuses(frames)
    const rta = this.rta
    if (rta) {
      if ('nodes' in rta)
        for (const x of rta.nodes) {
          const n = this.nodes[x.node]
          if (n?.live) this.rtaAdd(x.post ? n.post : n.pre, frames, (x.stage >= 0 ? (this.stage[x.stage * 3 + 2] ?? 0) : 1) / rta.nodes.length)
        }
      this.rtaSince += frames
    }
    this.measureTaps(frames, outputs)
    if (rta && this.rtaSince >= RTA_HOP) {
      // one block, oldest sample first; the ring restarts at 0 for the next quantum's sums
      const out = new Float32Array(RTA_N)
      out.set(this.rtaBuf.subarray(this.rtaPos))
      out.set(this.rtaBuf.subarray(0, this.rtaPos), RTA_N - this.rtaPos)
      this.port.postMessage({ t: 'rta', samples: out } satisfies FromMixWorklet)
      this.rtaSince = 0
    }
    if (rta) this.rtaPos = (this.rtaPos + frames) % RTA_N
    // after the nodes and taps: they have read the reverb sound and rack outputs of the last quantum
    this.runReverbs(frames)
    this.runRacks(frames)
    this.sincePeak += frames
    if (this.sincePeak >= sampleRate / METER_RATE) {
      const peaks: StageGains[] = []
      for (let b = 0; b < this.buses; b++) peaks.push([this.peak[b * 3], this.peak[b * 3 + 1], this.peak[b * 3 + 2]])
      const gr: number[] = []
      const eqOut: number[] = []
      this.nodes.forEach((n, k) => {
        gr.push(n.dyn[0]?.takeGr() ?? 1, n.dyn[1]?.takeGr() ?? 1)
        // without dynamics the EQ output is POST EQ
        eqOut.push(n.dynOn ? this.eqPeak[k] : this.nodePeak[2 * k + 1])
      })
      // racks[6k + 3s …]: rack slot k side s, gain reduction dB, input and output peak (premium and automix units)
      const racks: number[] = []
      // dynEq[4k + 2s …]: rack slot k side s, a Dynamic EQ's two band gains now (dB)
      const dynEq: number[] = []
      for (const r of this.racks) for (const u of r.sides) {
        racks.push(...u.takeMeters())
        dynEq.push(...u.bandGains())
      }
      // fxGr[k]: EFFECT rack k+1's GAIN REDUCTION meters (COMP260/276, M.BAND), dB
      const fxGr = this.reverbs.map((r) => r.dsp?.takeGr() ?? [])
      this.port.postMessage({ t: 'peak', peaks, taps: Array.from(this.tapPeak), nodes: Array.from(this.nodePeak), gr, eqOut, racks, dynEq, fxGr } satisfies FromMixWorklet)
      this.eqPeak.fill(0)
      this.peak.fill(0)
      this.tapPeak.fill(0)
      this.nodePeak.fill(0)
      this.sincePeak = 0
    }
    return true
  }
}

registerProcessor('console-mix', ConsoleMixProcessor)

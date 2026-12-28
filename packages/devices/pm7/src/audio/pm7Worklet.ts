// AudioWorklet: the PM7's mixing engine (OM p.16-36, RIVAGE PM Block Diagram p.6-10) in the shared engine's
// AudioContext, built like the DM7's (dm7Worklet.ts). Inputs: the engine's feeds (a source track after the head amp).
// The processing is the CL5's (eqDsp, dynDsp, delayDsp) and SILK; the levels come from the main thread as linear
// gains (model/gains.ts), so this file only sums, filters and multiplies.
//
// Every node (protocol.ts): SILK → digital gain, Ø → HPF, LPF → EQ → DYNAMICS 1 → 2, with the DELAY at its point
// between them and DIRECT OUT taken at its own; what it sends on is taken before its fader, with the fader in the gain. A node with no signal and nothing ringing costs nothing.
// Outputs: 0 = what the computer's speakers play (L, R), 1 = the stage subs (L, R).
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { DelayLine } from '@audiovibe/cl5/dsp/delayDsp'
import { Dynamics } from '@audiovibe/cl5/dsp/dynDsp'
import { FilterStage } from '@audiovibe/cl5/dsp/eqDsp'
import { AUX, AUX_TALK, BUSES, DIRECT0, JACKS, KEY_PORT, KEY_POST, KEY_PRE, MATRIX0, MIX0, MIX_STRIDE, N_MATRICES, N_MIXES, N_NODES, N_STRIPS, PHONES0, POINTS, RTA_SIZE, STA_L, ST_STRIDE, STRIP_STRIDE, TAPS, V_PORT, V_RACK, V_TAPE, VIRTUAL, type NodeProc, type OscProc, type Pm7Peaks, type Pm7Piece, type PortStage, type RtaSource, type ToPm7Worklet, type WorkletGains } from './protocol'
import { Tape } from './tape'
import { RackEngine, type Host } from './rackEngine'
import { Silk } from './silk'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void
declare const sampleRate: number

const Q = 128
const METER_RATE = 30
const buffer = () => new Float32Array(Q)

/** The detector of COMP260 (OM p.27, "RMS detection circuit"): the key's running RMS, a sine at its peak level. */
class Rms {
  private ms = 0
  private readonly c = 1 - Math.exp(-1 / (sampleRate * 0.01))
  run(key: Float32Array, out: Float32Array) {
    for (let i = 0; i < Q; i++) {
      this.ms += this.c * (key[i] * key[i] - this.ms)
      out[i] = Math.sqrt(2 * this.ms)
    }
    if (this.ms < 1e-20) this.ms = 0
  }
}

class Node {
  buf = buffer()
  /** Sound in it this quantum. */
  live = false
  dyn = [new Dynamics(sampleRate), new Dynamics(sampleRate)]
  private rms = [new Rms(), new Rms()]
  private useRms = [false, false]
  private silk = new Silk(sampleRate)
  private gain = 1
  private sign = 1
  private filter = new FilterStage(3)
  private filters: NodeProc['filter'] = []
  /** An INSERT at PRE FILTER: the digital gain comes before it, so not in the filter. */
  private early0 = false
  private eq: FilterStage
  private delay = new DelayLine(sampleRate)
  private delayAt = 4
  private directAt = -1
  keys = [KEY_POST, KEY_POST]
  private keep = false
  /** Before and after the EQ, for the processors they key; empty until one asks. */
  pre: Float32Array | null = null
  post: Float32Array | null = null
  /** Before its filters, while a cue takes it there. */
  raw: Float32Array | null = null
  /** What DIRECT OUT carries. */
  direct: Float32Array | null = null
  /** At the PRE points of the sends but PRE FADER: PRE FILTER, EQ, DYN1, DYN2 (of a bus: DELAY); empty until a send asks. */
  points: (Float32Array | null)[] = [null, null, null, null]
  /** Before a POST FADER delay. */
  early: Float32Array | null = null
  /** Peaks since the last report, per point. */
  peaks = new Float32Array(POINTS)
  constructor(bands: number) {
    this.eq = new FilterStage(bands)
  }
  set(p: NodeProc) {
    this.silk.set(p.silk)
    this.gain = Math.abs(p.gain)
    this.sign = Math.sign(p.gain) || 1
    this.filters = p.filter
    this.filter.set(p.filter, this.early0 ? 1 : p.gain)
    this.eq.set(p.eq, 1)
    this.dyn.forEach((d, i) => d.set(p.dyn[i]?.set ?? null))
    this.useRms = [0, 1].map((i) => p.dyn[i]?.rms ?? false)
    this.delay.set(p.delay)
    this.delayAt = p.delayAt
    this.directAt = p.direct
    this.keys = p.keys
    this.keep = p.keep
    this.pre = p.keys.includes(KEY_PRE) ? this.pre ?? buffer() : null
    this.post = p.keep || p.keys.length > 1 ? this.post ?? buffer() : null
    this.direct = p.direct >= 0 ? this.direct ?? buffer() : null
    this.points = this.points.map((b, i) => (p.points[i] ? b ?? buffer() : null))
    this.lateDelay = p.delay > 0 && p.delayAt === 5
    this.keepEarly()
  }
  /** Where the inserts of this strip are: at PRE FILTER, at POST ON (a send from PRE FADER does not hear those). */
  inserts(first: boolean, last: boolean) {
    if (first !== this.early0) { this.early0 = first; this.filter.set(this.filters, first ? 1 : this.gain * this.sign, true) }
    this.lateInsert = last
    this.keepEarly()
  }
  private lateDelay = false
  private lateInsert = false
  private keepEarly() { this.early = this.lateDelay || this.lateInsert ? this.early ?? buffer() : null }
  private meter(i: number, gain = 1) {
    const v = peak(this.buf) * gain
    if (v > this.peaks[i]) this.peaks[i] = v
  }
  /** DIRECT OUT and DELAY at point `i` of the signal. */
  private at(i: number, gain = 1) {
    if (this.directAt === i && this.direct) for (let j = 0; j < Q; j++) this.direct[j] = this.buf[j] * gain
    const point = this.points[i]
    if (point) for (let j = 0; j < Q; j++) point[j] = this.buf[j] * gain
    if (this.delayAt === i) this.late()
  }
  private late() {
    if (this.delay.samples || this.delay.ringing) this.delay.process(this.buf, Q)
  }
  /** From the input to its first point, PRE FILTER; then to PRE EQ, to PRE DYN1. An insert goes between a step and its point (`at`). */
  start() {
    const b = this.buf
    this.meter(0)
    if (this.silk.active) this.silk.process(b, Q)
    this.meter(1, this.gain)
    if (this.raw) for (let i = 0; i < Q; i++) this.raw[i] = b[i] * this.sign * this.gain
    if (this.early0) for (let i = 0; i < Q; i++) b[i] *= this.sign * this.gain
  }
  toFilter() {
    this.at(0, this.early0 ? 1 : this.sign * this.gain)
    if (!this.filter.passThrough) this.filter.process(this.buf, this.buf, Q)
    this.meter(2)
  }
  toEq() {
    const b = this.buf
    this.pre?.set(b)
    this.at(1)
    if (!this.eq.passThrough) this.eq.process(b, b, Q)
    this.meter(3)
  }
  toDyn() {
    if (this.post && (this.keep || this.dyn[1].active)) this.post.set(this.buf)
    this.at(2)
  }
  /** Its own signal as a key; what other keys need comes from the processor (Pm7Processor.key). */
  ownKey(i: number): Float32Array {
    return this.keys[i] === KEY_PRE && this.pre ? this.pre : i && this.post ? this.post : this.buf
  }
  dynamics(i: number, key: Float32Array, tmp: Float32Array) {
    if (this.dyn[i].active) {
      if (this.useRms[i]) this.rms[i].run(key, tmp)
      this.dyn[i].process(this.buf, this.useRms[i] ? tmp : key, this.buf, Q)
    }
    this.meter(4 + i)
  }
  toDyn2() { this.at(3) }
  /** To the fader; an output's delay is before its last insert, a channel's may be after. */
  last() { this.at(4) }
  finish() {
    this.meter(6)
    this.early?.set(this.buf)
    if (this.delayAt === 5) this.late()
  }
  /** After the inserts at POST ON: a DIRECT OUT from there. */
  postOn() { if (this.directAt === 5) this.direct?.set(this.buf) }
  ringing(): boolean {
    return this.filter.ringing || this.eq.ringing || this.delay.ringing
  }
}

function peak(b: Float32Array): number {
  let p = 0
  for (let i = 0; i < Q; i++) {
    const a = b[i] < 0 ? -b[i] : b[i]
    if (a > p) p = a
  }
  return p
}

/** dst += src × gain, ramped from g0 to g1 over the quantum (no zipper noise). */
function addTo(dst: Float32Array, src: Float32Array, g0: number, g1: number) {
  if (g0 === 0 && g1 === 0) return
  const d = (g1 - g0) / Q
  if (d === 0) for (let i = 0; i < Q; i++) dst[i] += src[i] * g1
  else for (let i = 0; i < Q; i++) dst[i] += src[i] * (g0 + d * i)
}

const SILENT: WorkletGains = {
  power: false, direct: new Float32Array(N_STRIPS), before: new Uint8Array(N_STRIPS * BUSES), beforeOut: new Uint8Array((N_MIXES + 4) * N_MATRICES), keyCue: null, rta: [], strips: new Float32Array(N_STRIPS * STRIP_STRIDE), mixes: new Float32Array(N_MIXES * MIX_STRIDE), stereo: new Float32Array(4 * ST_STRIDE),
  out: new Float32Array(N_NODES), taps: new Float32Array(TAPS * N_NODES), virtual: new Float32Array(VIRTUAL.length), mono: false,
  links: Array<boolean>(BUSES / 2).fill(false), jacks: Array<number>(JACKS).fill(-1), raw: [], aux: [],
  monitors: [0, 1].map(() => ({ delay: 0, dimCue: 1, cue: false, mode: 'LCR' as const, center: true, eq: [], dim: 1 })), cues: [0, 1].map(() => ({ mono: false, eq: [] })),
  phones: { from: 0, gain: 0, cue: false, monPost: false, cuePost: false, center: true }, osc: null, usb: { from: [-1, -1], gain: [1, 1], into: [], cue: ['', ''] },
  talk: { on: false, jack: 0, input: 0, jackHpf: [], inputHpf: [], silk: null, nodes: [], dim: 1, taps: [] },
}

/** The settings of an input port itself (OM p.117-123), or a side of the M/S decoder. */
class Port {
  buf = buffer()
  live = false
  sum: PortStage['sum'] = []
  private silk = new Silk(sampleRate)
  private filter = new FilterStage(1)
  set(p: PortStage) { this.sum = p.sum; this.silk.set(p.silk); this.filter.set(p.filter, 1) }
  run(input: (i: number) => Float32Array | undefined) {
    let has = false
    for (const [i, g] of this.sum) {
      const x = input(i)
      if (!x) continue
      if (!has) this.buf.fill(0)
      has = true
      addTo(this.buf, x, g, g)
    }
    if (!has && this.live) this.buf.fill(0)
    this.live = has || this.filter.ringing
    if (!this.live) return
    if (this.silk.active) this.silk.process(this.buf, Q)
    if (!this.filter.passThrough) this.filter.process(this.buf, this.buf, Q)
  }
}

/** The TALKBACK jack with no microphone: a test voice, noise in syllables, about four a second (as in the DM7). */
class Voice {
  buf = buffer()
  private lp = 0
  private bp = 0
  private t = 0
  run() {
    for (let i = 0; i < Q; i++) {
      this.lp += 0.25 * (Math.random() * 2 - 1 - this.lp)
      this.bp += 0.02 * (this.lp - this.bp)
      this.buf[i] = (this.lp - this.bp) * Math.max(0, Math.sin((2 * Math.PI * 4 * this.t) / sampleRate)) ** 2 * 1.6
      this.t = (this.t + 1) % sampleRate
    }
  }
}

/** The OSCILLATOR (OM p.177-179): one or two sines, pink noise, or pink noise in bursts. */
class Osc {
  out = [buffer(), buffer()]
  private phase = [0, 0]
  private pink = new Float32Array(7)
  private t = 0
  private filter = new FilterStage(4)
  set(o: OscProc) {
    this.filter.set(o.filter, 1)
  }
  /** Paul Kellet's pink noise, about −18 dB RMS. */
  private noise(): number {
    const p = this.pink
    const w = Math.random() * 2 - 1
    p[0] = 0.99886 * p[0] + w * 0.0555179
    p[1] = 0.99332 * p[1] + w * 0.0750759
    p[2] = 0.969 * p[2] + w * 0.153852
    p[3] = 0.8665 * p[3] + w * 0.3104856
    p[4] = 0.55 * p[4] + w * 0.5329522
    p[5] = -0.7616 * p[5] - w * 0.016898
    const v = p[0] + p[1] + p[2] + p[3] + p[4] + p[5] + p[6] + w * 0.5362
    p[6] = w * 0.115926
    return v * 0.11
  }
  run(o: OscProc) {
    if (o.mode.startsWith('SINE')) {
      const two = o.mode === 'SINE WAVE 2CH' ? 1 : 0
      for (let k = 0; k <= two; k++) {
        const step = (2 * Math.PI * o.freq[k]) / sampleRate
        for (let i = 0; i < Q; i++) {
          this.out[k][i] = Math.sin(this.phase[k]) * o.level[k]
          this.phase[k] = (this.phase[k] + step) % (2 * Math.PI)
        }
      }
      if (!two) this.out[1].set(this.out[0])
      return
    }
    const b = this.out[0]
    for (let i = 0; i < Q; i++) b[i] = this.noise() * o.level[0]
    if (!this.filter.passThrough) this.filter.process(b, b, Q)
    if (o.mode === 'BURST NOISE') {
      const width = o.width * sampleRate
      const all = width + o.interval * sampleRate
      for (let i = 0; i < Q; i++) {
        if (this.t >= width) b[i] = 0
        this.t = (this.t + 1) % all
      }
    }
    this.out[1].set(b)
  }
}

class Pm7Processor extends AudioWorkletProcessor {
  private nodes = Array.from({ length: N_NODES }, (_, k) => new Node(k < N_STRIPS ? 4 : 8))
  private map: number[][] = []
  /** KEY IN from input ports: node × 2 + processor → its signal, and the feeds it sums. */
  private portKeys = new Map<number, { buf: Float32Array; feeds: number[] }>()
  private cueFilter = new FilterStage(1)
  private rack = new RackEngine(sampleRate, N_STRIPS)
  /** A node, or after them a row of monitor and cue. */
  private host = (i: number): Host => (i < N_NODES ? this.nodes[i] : i >= PHONES0 ? this.rowsPh[i - PHONES0] : this.rows4[i - N_NODES])
  /** Level after the fader. */
  private level = (i: number) => this.next.out[i]
  private silent = buffer()
  private waves = [new Float32Array(RTA_SIZE), new Float32Array(RTA_SIZE)]
  private wavePos = 0
  /** Outputs over PORT-PORT: jack → the feeds it plays. */
  /** OUTBOARDs on output ports, by jack. */
  private boards = new Map<number, [string, number]>()
  private portBoards = new Map<string, number[]>()
  private portJacks = new Map<number, number[]>()
  private ports: Port[] = []
  private sides: [string, number][] = []
  /** Outputs with a delay or gain of their own. */
  private outs = new Map<number, { line: DelayLine; gain: number; now: number }>()
  private inputs: Float32Array[][] = []
  /** What stands at an input: a feed, or one of protocol.ts V_PORT, V_TAPE, V_RACK. */
  private in = (i: number): Float32Array | undefined => {
    if (i < V_PORT) return this.inputs[i]?.[0]
    if (i < V_TAPE) { const p = this.ports[i - V_PORT]; return p?.live ? p.buf : undefined }
    if (i < V_RACK) return this.tape.playing ? this.tape.out[i - V_TAPE] : undefined
    const side = this.sides[i - V_RACK]
    return side && this.rack.side(side[0], side[1])
  }
  private auxFeeds: number[][] = Array.from({ length: AUX }, () => [])
  private aux = Array.from({ length: AUX }, buffer)
  private cur = SILENT
  private next = SILENT
  private hear: 'phones' | 'stage' = 'phones'
  private rows = Array.from({ length: 4 }, () => new Float32Array(JACKS))
  /** The Rio output stage: channel k of output 2 and its row over the jacks (only rows with something in them). */
  private stageRows: [number, Float32Array][] = []
  private out2: Float32Array[] | undefined
  /** What each of VIRTUAL plays, before its level. */
  private taps = Array.from({ length: VIRTUAL.length }, buffer)
  private rows4 = Array.from({ length: TAPS }, (_, r): Host => ({ buf: this.taps[r], live: true }))
  /** Of MONITOR A, B: delays of L, R, C and of the cue heard in their place; EQs of L, R, C; the same for CUE OUT. */
  private late = Array.from({ length: 10 }, () => new DelayLine(sampleRate))
  private monEq = Array.from({ length: 6 }, () => new FilterStage(8))
  private cueEq = Array.from({ length: 4 }, () => new FilterStage(8))
  private phones = [buffer(), buffer()]
  private rowsPh = this.phones.map((buf): Host => ({ buf, live: true }))
  private cueBuf = [buffer(), buffer()]
  private osc = new Osc()
  private tape = new Tape(Q, (l, r) => this.port.postMessage({ t: 'piece', l, r, end: false } satisfies Pm7Piece))
  private tapeIn = [buffer(), buffer()]
  private tapeEnded = false
  private pUsb = new Float32Array(4)
  private talkHpf = [new FilterStage(1), new FilterStage(1)]
  private talkSilk = new Silk(sampleRate)
  private pExtra = new Float32Array(4)
  private back = new Map<number, Float32Array[]>()
  private all = Array.from({ length: N_STRIPS }, (_, k) => k)
  private jack = buffer()
  private key = buffer()
  private tmp = buffer()
  private voice = new Voice()
  private pDyn = [new Float32Array(N_NODES).fill(1), new Float32Array(N_NODES).fill(1)]
  private pJack = new Float32Array(JACKS)
  private pTaps = new Float32Array(VIRTUAL.length)
  private since = 0

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<ToPm7Worklet>) => {
      const m = e.data
      if (m.t === 'inputs') {
        this.map = m.map
        this.portKeys = new Map(m.keys.map(([n, i, feeds]) => [n * 2 + i, { buf: buffer(), feeds }]))
        this.portJacks = new Map(m.jacks)
        this.portBoards = new Map(m.boards)
        this.auxFeeds = m.aux
        this.ports = m.ports.map((p, k) => { const x = this.ports[k] ?? new Port(); x.set(p); return x })
        this.sides = m.sides
        const own = new Set(m.outs.map((x) => x[0]))
        for (const [j, o] of this.outs) if (!own.has(j)) { o.line.set(0); o.gain = 1 }
        for (const [j, delay, gain] of m.outs) {
          let o = this.outs.get(j)
          if (!o) this.outs.set(j, (o = { line: new DelayLine(sampleRate), gain, now: 1 }))
          o.line.set(delay)
          o.gain = gain
        }
      }
      else if (m.t === 'rack') {
        this.rack.setUnits(m.units)
        if (m.wires) {
          this.rack.wire(m.wires)
          this.boards = new Map(m.wires.outs.map(([j, id, side]) => [j, [id, side]]))
          this.nodes.forEach((n, k) => n.inserts(this.rack.has(k, 0), this.rack.has(k, 5)))
        }
      }
      else if (m.t === 'tape') {
        const { tape } = this
        if (m.song !== undefined) { tape.load(m.song); this.tapeEnded = false }
        if (m.pos !== undefined) tape.pos = Math.max(0, Math.round(m.pos))
        if (m.play !== undefined) tape.playing = m.play
        if (m.record === false && tape.recording) { tape.flush(); this.port.postMessage({ t: 'piece', l: new Float32Array(0), r: new Float32Array(0), end: true } satisfies Pm7Piece) }
        if (m.record !== undefined) tape.recording = m.record
      }
      else if (m.t === 'proc') for (const [k, p] of m.list) this.nodes[k].set(p)
      else if (m.t === 'gains') {
        this.next = m.gains
        const g = m.gains
        if (g.keyCue) this.cueFilter.set(g.keyCue.filter, 1)
        g.monitors.forEach((x, k) => {
          for (let i = 0; i < 3; i++) this.monEq[k * 3 + i].set(x.eq, 1)
          for (let i = 0; i < 5; i++) this.late[k * 5 + i].set(x.delay)
        })
        g.cues.forEach((x, k) => { for (let i = 0; i < 2; i++) this.cueEq[k * 2 + i].set(x.eq, 1) })
        this.talkHpf[0].set(g.talk.jackHpf, 1)
        this.talkHpf[1].set(g.talk.inputHpf, 1)
        this.talkSilk.set(g.talk.silk)
        if (g.osc) this.osc.set(g.osc)
        const raw = new Set(g.raw.map((x) => x[1]))
        for (let k = 0; k < N_STRIPS; k++) this.nodes[k].raw = raw.has(k) ? this.nodes[k].raw ?? buffer() : null
      }
      else {
        this.hear = m.hear
        this.rows.forEach((r, k) => {
          r.fill(0)
          r.set(m.rows[k].slice(0, JACKS))
        })
        this.stageRows = (m.stage ?? []).flatMap((r, k): [number, Float32Array][] => (r.some((g) => g !== 0) ? [[k, rowOf(r, JACKS)]] : []))
      }
    }
  }

  /** Adds a node to a bus node. */
  private feed(to: number, from: Node, g0: number, g1: number) {
    if (g0 === 0 && g1 === 0) return
    const n = this.nodes[to]
    addTo(n.buf, from.buf, g0, g1)
    n.live = true
  }

  /** A bus into a matrix, `at`: from which of its PRE points (0: after its fader). */
  private toMatrix(j: number, from: Node, at: number, g0: number, g1: number) {
    const point = at ? from.points[at - 1] ?? from.early : null
    if (!point) return this.feed(MATRIX0 + j, from, g0, g1)
    if (!g0 && !g1) return
    addTo(this.nodes[MATRIX0 + j].buf, point, g0, g1)
    this.nodes[MATRIX0 + j].live = true
  }

  /** The key signal of processor `i` of node `k` (KEY IN SOURCE). */
  private keyOf(k: number, i: number): Float32Array {
    const n = this.nodes[k]
    const from = n.keys[i] ?? KEY_POST
    if (from === KEY_PORT) return this.portKeys.get(k * 2 + i)?.buf ?? this.silent
    if (from >= 0) return this.nodes[from].live ? this.nodes[from].post ?? this.silent : this.silent
    return n.ownKey(i)
  }

  private meterDyn(k: number) {
    const n = this.nodes[k]
    n.dyn.forEach((d, i) => { if (d.active) this.pDyn[i][k] = Math.min(this.pDyn[i][k], d.takeGr()) })
  }

  /** One stage of some nodes, then their inserts at the point it ends at. */
  private stage(list: number[], run: (n: Node) => void, point: number) {
    for (const k of list) if (this.nodes[k].live) run(this.nodes[k])
    this.rack.insert(this.host, list[0], point)
  }

  /** The processing of two buses side by side; a stereo pair's dynamics read the louder side. */
  private bus(k: number, two: boolean) {
    const [n, r] = [this.nodes[k], this.nodes[k + 1]]
    const pair = [k, k + 1]
    this.rack.wake(this.host, k)
    for (const x of [n, r]) x.live ||= x.ringing()
    if (two) n.live = r.live = n.live || r.live
    if (!n.live && !r.live) return
    this.stage(pair, (x) => x.start(), 0)
    this.stage(pair, (x) => x.toFilter(), 1)
    this.stage(pair, (x) => x.toEq(), 2)
    for (const i of pair) if (this.nodes[i].live) this.nodes[i].toDyn()
    let key = this.keyOf(k, 0)
    let keyR = this.keyOf(k + 1, 0)
    if (two && n.dyn[0].active) {
      const [l, o] = [key, keyR]
      key = keyR = this.key
      for (let i = 0; i < Q; i++) key[i] = Math.max(Math.abs(l[i]), Math.abs(o[i]))
    }
    if (n.live) n.dynamics(0, key, this.tmp)
    if (r.live) r.dynamics(0, keyR, this.tmp)
    this.rack.insert(this.host, k, 3)
    this.stage(pair, (x) => { x.toDyn2(); x.last() }, 4)
    for (const i of pair) if (this.nodes[i].live) this.nodes[i].finish()
    this.rack.insert(this.host, k, 5, this.level)
    for (const i of pair) if (this.nodes[i].live) this.meterDyn(i)
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const a = this.cur
    const b = this.next
    const nodes = this.nodes
    for (let k = N_STRIPS; k < N_NODES; k++) {
      nodes[k].buf.fill(0)
      nodes[k].live = false
    }

    const osc = b.osc
    if (osc) this.osc.run(osc)
    const played = new Set(osc?.nodes)

    const back = this.back
    back.clear()
    // the USB recorder's playback, after its GAIN
    if (b.power && this.tape.play()) this.tapeEnded = true
    if (!b.power) for (const x of this.tape.out) x.fill(0)
    this.tape.out.forEach((x, k) => {
      for (let i = 0; i < Q; i++) x[i] *= a.usb.gain[1] + ((b.usb.gain[1] - a.usb.gain[1]) * i) / Q
      this.pUsb[2 + k] = Math.max(this.pUsb[2 + k], peak(x))
    })
    if (this.tape.playing) for (const [ch, k] of b.usb.into) back.set(ch, [...(back.get(ch) ?? []), this.tape.out[k]])
    this.inputs = inputs
    for (const p of this.ports) p.run(this.in)
    for (let k = 0; k < AUX; k++) {
      const x = this.aux[k]
      x.fill(0)
      for (const i of this.auxFeeds[k] ?? []) { const v = this.in(i); if (v && b.power) addTo(x, v, 1, 1) }
    }
    if (b.power) this.rack.returns((ch, x) => back.set(ch, [...(back.get(ch) ?? []), x]))
    for (let k = 0; k < N_STRIPS; k++) {
      const n = nodes[k]
      let has = false
      if (played.has(k)) {
        n.buf.set(this.osc.out[k % 2])
        has = true
      }
      if (b.power) for (const i of this.map[k] ?? []) {
        const x = this.in(i)
        if (!x) continue
        if (!has) n.buf.fill(0)
        has = true
        for (let j = 0; j < Q; j++) n.buf[j] += x[j]
      }
      for (const x of back.get(k) ?? []) {
        if (!has) n.buf.fill(0)
        has = true
        for (let j = 0; j < Q; j++) n.buf[j] += x[j]
      }
      if (!has) {
        n.live = b.power && n.ringing()
        if (!n.live) continue
        n.buf.fill(0)
      }
      n.live = true
    }
    const all = this.all
    this.rack.outboards(this.portBoards, this.in)
    if (b.power) this.rack.wake(this.host, 0)
    this.stage(all, (n) => n.start(), 0)
    this.stage(all, (n) => n.toFilter(), 1)
    this.stage(all, (n) => n.toEq(), 2)
    for (const k of all) if (nodes[k].live) nodes[k].toDyn()
    for (const { buf, feeds } of this.portKeys.values()) {
      buf.fill(0)
      for (const i of feeds) { const x = this.in(i); if (x) addTo(buf, x, 1, 1) }
    }
    // a channel may be keyed by any other: all are through their EQ now
    for (let k = 0; k < N_STRIPS; k++) {
      const n = nodes[k]
      if (!n.live) continue
      n.dynamics(0, this.keyOf(k, 0), this.tmp)
    }
    this.rack.insert(this.host, 0, 3)
    for (let k = 0; k < N_STRIPS; k++) if (nodes[k].live) {
      nodes[k].toDyn2()
      nodes[k].dynamics(1, this.keyOf(k, 1), this.tmp)
    }
    this.rack.insert(this.host, 0, 4)
    for (const k of all) if (nodes[k].live) { nodes[k].last(); nodes[k].finish() }
    this.rack.insert(this.host, 0, 5, this.level)
    for (let k = 0; k < N_STRIPS; k++) {
      const n = nodes[k]
      if (!n.live) continue
      n.postOn()
      this.meterDyn(k)
      const o = k * STRIP_STRIDE
      for (let j = 0; j < 4; j++) this.feed(STA_L + j, n, a.strips[o + j], b.strips[o + j])
      const early = n.early
      for (let j = 0; j < BUSES; j++) {
        const g0 = a.strips[o + 4 + j]
        const g1 = b.strips[o + 4 + j]
        const at = b.before[k * BUSES + j]
        const from = at && (g0 || g1) ? n.points[at - 1] ?? early : null
        if (from) {
          addTo(nodes[MIX0 + j].buf, from, g0, g1)
          nodes[MIX0 + j].live = true
        } else this.feed(MIX0 + j, n, g0, g1)
      }
    }

    this.talk(a, b)
    if (osc) for (const k of osc.nodes) if (k >= N_STRIPS) {
      addTo(nodes[k].buf, this.osc.out[k % 2], 1, 1)
      nodes[k].live = true
    }

    // MIX → STEREO and MATRIX; STEREO → MATRIX; MATRIX
    this.buses(MIX0, N_MIXES, 0)
    for (let k = 0; k < N_MIXES; k++) {
      const n = nodes[MIX0 + k]
      if (!n.live) continue
      const o = k * MIX_STRIDE
      for (let j = 0; j < 4; j++) this.feed(STA_L + j, n, a.mixes[o + j], b.mixes[o + j])
      for (let j = 0; j < N_MATRICES; j++) this.toMatrix(j, n, b.beforeOut[k * N_MATRICES + j], a.mixes[o + 4 + j], b.mixes[o + 4 + j])
    }
    if (b.mono) {
      const l = nodes[STA_L + 2]
      const r = nodes[STA_L + 3]
      for (let i = 0; i < Q; i++) l.buf[i] = r.buf[i] = (l.buf[i] + r.buf[i]) / 2
      l.live = r.live = l.live || r.live
    }
    for (let k = 0; k < 4; k += 2) this.bus(STA_L + k, true)
    for (let k = 0; k < 4; k++) {
      const n = nodes[STA_L + k]
      if (n.live) for (let j = 0; j < N_MATRICES; j++) this.toMatrix(j, n, b.beforeOut[(N_MIXES + k) * N_MATRICES + j], a.stereo[k * ST_STRIDE + j], b.stereo[k * ST_STRIDE + j])
    }
    this.buses(MATRIX0, N_MATRICES, N_MIXES / 2)

    this.rack.sends(this.host, (k) => [a.out[k], b.out[k]])
    for (const k of [0, 1]) {
      const x = this.tapeIn[k]
      x.fill(0)
      const s = b.usb.from[k]
      if (s >= 0) {
        const d = s - DIRECT0
        const from = nodes[d >= 0 ? d : s]
        const level = (w: WorkletGains) => (w.usb.from[k] === s ? (d >= 0 ? w.direct[d] : w.out[s]) * w.usb.gain[0] : 0)
        if (from.live) addTo(x, d >= 0 ? from.direct ?? this.silent : from.buf, level(a), level(b))
      }
      this.pUsb[k] = Math.max(this.pUsb[k], peak(x))
    }
    this.tape.record(this.tapeIn[0], this.tapeIn[1])
    this.monitors(a, b)

    const [o0, o1] = outputs
    const stage = this.hear === 'stage' ? [o0[0], o0[1], o1?.[0], o1?.[1]] : null
    this.out2 = outputs[2]
    for (let j = 0; j < JACKS; j++) {
      const ports = this.portJacks.get(j)
      if (ports && b.power) {
        this.jack.fill(0)
        for (const i of ports) { const x = this.in(i); if (x) addTo(this.jack, x, 1, 1) }
        this.play(j, stage)
        continue
      }
      const board = this.boards.get(j)
      if (board && b.power) {
        this.jack.set(this.rack.outboard(...board) ?? this.silent)
        this.play(j, stage)
        continue
      }
      const s = b.jacks[j]
      if (s < 0) continue
      const d = s - DIRECT0
      const v = d >= 0 ? -1 : s - N_NODES
      const src = d >= 0 ? nodes[d].direct ?? this.silent : v >= 0 ? this.taps[v] : nodes[s].buf
      const level = (w: WorkletGains) => (d >= 0 ? w.direct[d] : v >= 0 ? w.virtual[v] : w.out[s])
      const g1 = level(b)
      const g0 = a.jacks[j] !== s ? 0 : level(a)
      this.jack.fill(0)
      if (v >= 0 || nodes[d >= 0 ? d : s].live) addTo(this.jack, src, g0, g1)
      this.play(j, stage)
    }
    if (!stage) for (const r of [0, 1]) if (o0[r]) addTo(o0[r], this.phones[r], a.phones.gain, b.phones.gain)

    this.cur = b
    this.since += Q
    if (this.since >= sampleRate / METER_RATE) this.report()
    return true
  }

  private play(j: number, stage: (Float32Array | undefined)[] | null) {
    const own = this.outs.get(j)
    if (own) {
      if (own.line.samples || own.line.ringing) own.line.process(this.jack, Q)
      const d = (own.gain - own.now) / Q
      for (let i = 0; i < Q; i++) this.jack[i] *= own.now + d * i
      own.now = own.gain
    }
    const p = peak(this.jack)
    if (p > this.pJack[j]) this.pJack[j] = p
    stage?.forEach((t, r) => { if (t && this.rows[r][j]) addTo(t, this.jack, this.rows[r][j], this.rows[r][j]) })
    // the Rio OUT jacks the Rio output stage carries, whatever the speakers play
    for (const [k, row] of this.stageRows) { const t = this.out2?.[k]; if (t && row[j]) addTo(t, this.jack, row[j], row[j]) }
  }

  private peakExtra(i: number, buf: Float32Array) {
    this.pExtra[i] = Math.max(this.pExtra[i], peak(buf))
  }

  /** TALKBACK jack and INPUT TO TALKBACK into the TALKBACK OUT and the buses of the talk group, whose own sound it dims. */
  private talk(a: WorkletGains, b: WorkletGains) {
    const out = this.taps[VIRTUAL.length - 1]
    out.fill(0)
    const [x, y] = [a.talk, b.talk]
    if (b.power) {
      this.voice.run()
      const v = this.voice.buf
      if (!this.talkHpf[0].passThrough) this.talkHpf[0].process(v, v, Q)
      const i = this.aux[AUX_TALK]
      if (this.talkSilk.active) this.talkSilk.process(i, Q)
      if (!this.talkHpf[1].passThrough) this.talkHpf[1].process(i, i, Q)
      for (let j = 0; j < Q; j++) v[j] *= y.jack
      this.peakExtra(0, v)
      this.peakExtra(1, i)
      const [g0, g1] = [x.on ? 1 : 0, y.on ? 1 : 0]
      addTo(out, v, g0, g1)
      addTo(out, i, g0 * x.input, g1 * y.input)
    }
    if (!y.on && !x.on) return
    const dim = y.on ? y.dim : 1
    for (const k of y.nodes) {
      const n = this.nodes[k]
      if (n.live && dim !== 1) for (let j = 0; j < Q; j++) n.buf[j] *= dim
      addTo(n.buf, out, 1, 1)
      n.live = true
    }
  }

  /** MONITOR, CUE and PHONES (OM p.36-37, p.185). */
  private monitors(a: WorkletGains, b: WorkletGains) {
    const { nodes, taps } = this
    for (let r = 0; r < TAPS; r++) {
      const t = taps[r]
      t.fill(0)
      const o = r * N_NODES
      for (let k = 0; k < N_NODES; k++) if (nodes[k].live) addTo(t, nodes[k].buf, a.taps[o + k], b.taps[o + k])
    }
    for (const [r, k, g] of b.raw) if (nodes[k].live && nodes[k].raw) addTo(taps[r], nodes[k].raw!, g, g)
    for (const [i, r, g] of b.aux) addTo(taps[r], this.aux[i], g, g)
    for (const r of b.talk.taps) addTo(taps[r], taps[VIRTUAL.length - 1], 1, 1)
    if (b.osc) for (const r of b.osc.taps) addTo(taps[r], this.osc.out[r < 4 ? r % 2 : 0], 1, 1)
    if (b.osc) { this.peakExtra(2, this.osc.out[0]); this.peakExtra(3, this.osc.out[1]) }
    // KEY IN CUE takes CUE A
    const kc = b.keyCue
    if (kc && nodes[kc.node].live) {
      const n = nodes[kc.node]
      this.tmp.set((n.keys[kc.dyn] ?? KEY_POST) === KEY_POST ? n.post ?? n.buf : this.keyOf(kc.node, kc.dyn))
      if (!this.cueFilter.passThrough) this.cueFilter.process(this.tmp, this.tmp, Q)
      for (const r of [4, 5]) addTo(taps[r], this.tmp, kc.gain, kc.gain)
    }
    this.rack.cues((r, x) => addTo(taps[r], x, 1, 1), [4, 5])
    b.usb.cue.forEach((c, k) => { if (c) for (const r of [0, 1]) addTo(taps[4 + 2 * k + r], c === 'in' ? this.tapeIn[r] : this.tape.out[r], 1, 1) })
    b.monitors.forEach((m, k) => {
      const lrc = [taps[2 * k], taps[2 * k + 1], taps[8 + k]]
      const cue = [taps[4 + 2 * k], taps[5 + 2 * k]]
      const p = k === b.phones.from ? b.phones : null
      const hear = (post: boolean) => {
        if (!p) return
        const c = p.center ? Math.SQRT1_2 : 0
        for (const r of [0, 1]) {
          if (p.cue && p.cuePost === post) this.phones[r].set(cue[r])
          else if (!p.cue && p.monPost === post) for (let i = 0; i < Q; i++) this.phones[r][i] = lrc[r][i] + lrc[2][i] * c
        }
      }
      hear(false)
      cue.forEach((x, r) => this.cueBuf[r].set(x))
      const line = (x: Float32Array, i: number) => { const d = this.late[5 * k + i]; if (d.samples || d.ringing) d.process(x, Q) }
      lrc.forEach(line)
      this.cueBuf.forEach((x, i) => line(x, 3 + i))
      if (p?.cue && p.cuePost) this.cueBuf.forEach((x, r) => this.phones[r].set(x))
      else if (!p?.cue) hear(true)
      if (m.cue) { lrc[0].set(this.cueBuf[0]); lrc[1].set(this.cueBuf[1]); lrc[2].fill(0) }
      const [l, r, c] = lrc
      const g = m.dim * (m.cue ? 1 : m.dimCue)
      for (let i = 0; i < Q; i++) {
        const cc = m.center ? c[i] : 0
        const x = m.mode === 'LCR' ? 0 : cc * Math.SQRT1_2
        const [ll, rr] = [l[i] + x, r[i] + x]
        l[i] = (m.mode === 'MONO' ? (ll + rr) / 2 : ll) * g
        r[i] = (m.mode === 'MONO' ? (ll + rr) / 2 : rr) * g
        c[i] = m.mode === 'LCR' ? cc * g : 0
      }
      lrc.forEach((x, i) => { const e = this.monEq[3 * k + i]; if (!e.passThrough) e.process(x, x, Q) })
      this.rack.insert(this.host, N_NODES + 2 * k, 0)
      // CUE OUT
      const mode = b.cues[k]
      if (mode.mono) for (let i = 0; i < Q; i++) cue[0][i] = cue[1][i] = (cue[0][i] + cue[1][i]) / 2
      cue.forEach((x, i) => { const e = this.cueEq[2 * k + i]; if (!e.passThrough) e.process(x, x, Q) })
      this.rack.insert(this.host, N_NODES + 4 + 2 * k, 0)
    })
    this.rack.insert(this.host, PHONES0, 0)
    taps.forEach((t, r) => { this.pTaps[r] = Math.max(this.pTaps[r], peak(t)) })
    if (b.rta.length) {
      b.rta.forEach((s, k) => this.waves[k].set(this.look(s), this.wavePos))
      this.wavePos = (this.wavePos + Q) % RTA_SIZE
    }
  }

  private look(s: RtaSource): Float32Array {
    if (s.from === 'tap') return this.taps[s.i]
    if (s.from === 'aux') return this.aux[s.i]
    const n = this.nodes[s.i]
    return n.live ? (s.eq ? n.post ?? n.buf : n.buf) : this.silent
  }

  private buses(first: number, count: number, pair0: number) {
    for (let k = 0; k < count; k += 2) {
      this.bus(first + k, this.next.links[pair0 + k / 2])
    }
  }

  private report() {
    const nodes = new Float32Array(N_NODES * POINTS)
    this.nodes.forEach((n, k) => {
      nodes.set(n.peaks, k * POINTS)
      n.peaks.fill(0)
    })
    const waves = this.next.rta.map((_, k) => {
      const wave = new Float32Array(RTA_SIZE)
      wave.set(this.waves[k].subarray(this.wavePos))
      wave.set(this.waves[k].subarray(0, this.wavePos), RTA_SIZE - this.wavePos)
      return wave
    })
    this.port.postMessage({ t: 'meters', nodes, dyn1: this.pDyn[0].slice(), dyn2: this.pDyn[1].slice(), jacks: this.pJack.slice(), taps: this.pTaps.slice(), extra: this.pExtra.slice(), usb: this.pUsb.slice(), tape: { pos: this.tape.pos, ended: this.tapeEnded }, waves, rack: this.rack.meters() } satisfies Pm7Peaks)
    for (const p of this.pDyn) p.fill(1)
    this.pJack.fill(0)
    this.pTaps.fill(0)
    this.pExtra.fill(0)
    this.pUsb.fill(0)
    this.tapeEnded = false
    this.since = 0
  }
}

registerProcessor('pm7-mix', Pm7Processor)

/** A row over n jacks, zeros past what was sent. */
function rowOf(r: number[], n: number): Float32Array {
  const x = new Float32Array(n)
  x.set(r.slice(0, n))
  return x
}

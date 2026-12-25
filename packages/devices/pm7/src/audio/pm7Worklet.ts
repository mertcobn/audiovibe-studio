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
import { BUSES, DIRECT0, JACKS, KEY_PORT, KEY_POST, KEY_PRE, MATRIX0, MIX0, MIX_STRIDE, N_MATRICES, N_MIXES, N_NODES, N_STRIPS, POINTS, RTA_SIZE, STA_L, ST_STRIDE, STRIP_STRIDE, TAPS, VIRTUAL, type NodeProc, type Pm7Peaks, type ToPm7Worklet, type WorkletGains } from './protocol'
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
  private eq: FilterStage
  private delay = new DelayLine(sampleRate)
  private delayAt = 4
  private directAt = -1
  keys = [KEY_POST, KEY_POST]
  private keep = false
  /** Before and after the EQ, for the processors they key; empty until one asks. */
  pre: Float32Array | null = null
  post: Float32Array | null = null
  /** What DIRECT OUT carries. */
  direct: Float32Array | null = null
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
    this.filter.set(p.filter, p.gain)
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
    this.early = p.delay && p.delayAt === 5 ? this.early ?? buffer() : null
  }
  private meter(i: number, gain = 1) {
    const v = peak(this.buf) * gain
    if (v > this.peaks[i]) this.peaks[i] = v
  }
  /** DIRECT OUT and DELAY at point `i` of the signal. */
  private at(i: number, gain = 1) {
    if (this.directAt === i && this.direct) for (let j = 0; j < Q; j++) this.direct[j] = this.buf[j] * gain
    if (this.delayAt === i) this.late()
  }
  private late() {
    if (this.delay.samples || this.delay.ringing) this.delay.process(this.buf, Q)
  }
  /** From the input to the EQ. */
  filters() {
    const b = this.buf
    this.meter(0)
    if (this.silk.active) this.silk.process(b, Q)
    this.meter(1, this.gain)
    this.at(0, this.sign * this.gain)
    if (!this.filter.passThrough) this.filter.process(b, b, Q)
    this.meter(2)
    this.pre?.set(b)
    this.at(1)
    if (!this.eq.passThrough) this.eq.process(b, b, Q)
    this.meter(3)
    if (this.post && (this.keep || this.dyn[1].active)) this.post.set(b)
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
    if (!i) this.at(3)
  }
  finish() {
    this.at(4)
    this.meter(6)
    this.early?.set(this.buf)
    if (this.delayAt === 5) this.late()
  }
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
  power: false, direct: new Float32Array(N_STRIPS), before: new Uint8Array(N_STRIPS * BUSES), keyCue: null, rta: -1, strips: new Float32Array(N_STRIPS * STRIP_STRIDE), mixes: new Float32Array(N_MIXES * MIX_STRIDE), stereo: new Float32Array(4 * ST_STRIDE),
  out: new Float32Array(N_NODES), taps: new Float32Array(TAPS * 2 * N_NODES), virtual: new Float32Array(VIRTUAL.length), mono: false,
  links: Array<boolean>(BUSES / 2).fill(false), jacks: Array<number>(JACKS).fill(-1), phones: 0, talk: { gain: 0, to: [] },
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

class Pm7Processor extends AudioWorkletProcessor {
  private nodes = Array.from({ length: N_NODES }, (_, k) => new Node(k < N_STRIPS ? 4 : 8))
  private map: number[][] = []
  /** KEY IN from input ports: node × 2 + processor → its signal, and the feeds it sums. */
  private portKeys = new Map<number, { buf: Float32Array; feeds: number[] }>()
  private cueFilter = new FilterStage(1)
  private silent = buffer()
  private wave = new Float32Array(RTA_SIZE)
  private wavePos = 0
  private cur = SILENT
  private next = SILENT
  private hear: 'phones' | 'stage' = 'phones'
  private rows = Array.from({ length: 4 }, () => new Float32Array(JACKS))
  /** MONITOR A L, R, B L, R, CUE A L, R, B L, R (VIRTUAL). */
  private taps = Array.from({ length: TAPS * 2 }, buffer)
  private jack = buffer()
  private key = buffer()
  private tmp = buffer()
  private voice = new Voice()
  private pDyn = [new Float32Array(N_NODES).fill(1), new Float32Array(N_NODES).fill(1)]
  private pJack = new Float32Array(JACKS)
  private pTaps = new Float32Array(TAPS * 2)
  private since = 0

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<ToPm7Worklet>) => {
      const m = e.data
      if (m.t === 'inputs') {
        this.map = m.map
        this.portKeys = new Map(m.keys.map(([n, i, feeds]) => [n * 2 + i, { buf: buffer(), feeds }]))
      }
      else if (m.t === 'proc') for (const [k, p] of m.list) this.nodes[k].set(p)
      else if (m.t === 'gains') {
        this.next = m.gains
        if (m.gains.keyCue) this.cueFilter.set(m.gains.keyCue.filter, 1)
      }
      else {
        this.hear = m.hear
        this.rows.forEach((r, k) => {
          r.fill(0)
          r.set(m.rows[k].slice(0, JACKS))
        })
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

  /** The processing of a bus, or of both sides of a stereo one: their dynamics read the louder side. */
  private bus(k: number, two: boolean) {
    const n = this.nodes[k]
    const r = two ? this.nodes[k + 1] : null
    const go = n.live || n.ringing() || (r !== null && (r.live || r.ringing()))
    if (!go) return
    for (const x of r ? [n, r] : [n]) {
      x.live = true
      x.filters()
    }
    let key = this.keyOf(k, 0)
    if (r && n.dyn[0].active) {
      const l = key
      const o = this.keyOf(k + 1, 0)
      key = this.key
      for (let i = 0; i < Q; i++) key[i] = Math.max(Math.abs(l[i]), Math.abs(o[i]))
    }
    n.dynamics(0, key, this.tmp)
    r?.dynamics(0, key, this.tmp)
    n.finish()
    r?.finish()
    this.meterDyn(k)
    if (r) this.meterDyn(k + 1)
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const a = this.cur
    const b = this.next
    const nodes = this.nodes
    for (let k = N_STRIPS; k < N_NODES; k++) {
      nodes[k].buf.fill(0)
      nodes[k].live = false
    }

    for (let k = 0; k < N_STRIPS; k++) {
      const n = nodes[k]
      let has = false
      if (b.power) for (const i of this.map[k] ?? []) {
        const x = inputs[i]?.[0]
        if (!x) continue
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
      n.filters()
    }
    for (const { buf, feeds } of this.portKeys.values()) {
      buf.fill(0)
      for (const i of feeds) if (inputs[i]?.[0]) addTo(buf, inputs[i][0], 1, 1)
    }
    // a channel may be keyed by any other: all are through their EQ now
    for (let k = 0; k < N_STRIPS; k++) {
      const n = nodes[k]
      if (!n.live) continue
      n.dynamics(0, this.keyOf(k, 0), this.tmp)
      n.dynamics(1, this.keyOf(k, 1), this.tmp)
      n.finish()
      this.meterDyn(k)
      const o = k * STRIP_STRIDE
      for (let j = 0; j < 4; j++) this.feed(STA_L + j, n, a.strips[o + j], b.strips[o + j])
      const early = n.early
      for (let j = 0; j < BUSES; j++) {
        const g0 = a.strips[o + 4 + j]
        const g1 = b.strips[o + 4 + j]
        if (early && b.before[k * BUSES + j] && (g0 || g1)) {
          addTo(nodes[MIX0 + j].buf, early, g0, g1)
          nodes[MIX0 + j].live = true
        } else this.feed(MIX0 + j, n, g0, g1)
      }
    }

    if (a.talk.gain || b.talk.gain) {
      this.voice.run()
      b.talk.to.forEach((on, i) => {
        if (!on) return
        for (const k of i < BUSES ? [MIX0 + i] : [STA_L + 2 * (i - BUSES), STA_L + 2 * (i - BUSES) + 1]) {
          addTo(nodes[k].buf, this.voice.buf, a.talk.gain, b.talk.gain)
          nodes[k].live = true
        }
      })
    }

    // MIX → STEREO and MATRIX; STEREO → MATRIX; MATRIX
    this.buses(MIX0, N_MIXES, 0)
    for (let k = 0; k < N_MIXES; k++) {
      const n = nodes[MIX0 + k]
      if (!n.live) continue
      const o = k * MIX_STRIDE
      for (let j = 0; j < 4; j++) this.feed(STA_L + j, n, a.mixes[o + j], b.mixes[o + j])
      for (let j = 0; j < N_MATRICES; j++) this.feed(MATRIX0 + j, n, a.mixes[o + 4 + j], b.mixes[o + 4 + j])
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
      if (n.live) for (let j = 0; j < N_MATRICES; j++) this.feed(MATRIX0 + j, n, a.stereo[k * ST_STRIDE + j], b.stereo[k * ST_STRIDE + j])
    }
    this.buses(MATRIX0, N_MATRICES, N_MIXES / 2)

    // MONITOR and CUE
    this.taps.forEach((t, r) => {
      t.fill(0)
      const o = r * N_NODES
      for (let k = 0; k < N_NODES; k++) if (nodes[k].live) addTo(t, nodes[k].buf, a.taps[o + k], b.taps[o + k])
    })
    // KEY IN CUE takes CUE A and, as every cue, the monitor's place
    const kc = b.keyCue
    if (kc && nodes[kc.node].live) {
      const n = nodes[kc.node]
      this.tmp.set((n.keys[kc.dyn] ?? KEY_POST) === KEY_POST ? n.post ?? n.buf : this.keyOf(kc.node, kc.dyn))
      if (!this.cueFilter.passThrough) this.cueFilter.process(this.tmp, this.tmp, Q)
      for (const r of [0, 1, 4, 5]) addTo(this.taps[r], this.tmp, kc.gain, kc.gain)
    }
    this.taps.forEach((t, r) => { this.pTaps[r] = Math.max(this.pTaps[r], peak(t)) })
    if (b.rta >= 0) {
      const x = nodes[b.rta]
      const eq = x.post ?? x.buf
      for (let i = 0; i < Q; i++) this.wave[this.wavePos + i] = x.live ? eq[i] : 0
      this.wavePos = (this.wavePos + Q) % RTA_SIZE
    }

    const [o0, o1] = outputs
    const stage = this.hear === 'stage' ? [o0[0], o0[1], o1?.[0], o1?.[1]] : null
    for (let j = 0; j < JACKS; j++) {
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
      const p = peak(this.jack)
      if (p > this.pJack[j]) this.pJack[j] = p
      stage?.forEach((t, r) => { if (t && this.rows[r][j]) addTo(t, this.jack, this.rows[r][j], this.rows[r][j]) })
    }
    if (!stage) for (const r of [0, 1]) if (o0[r]) addTo(o0[r], this.taps[r], a.phones, b.phones)

    this.cur = b
    this.since += Q
    if (this.since >= sampleRate / METER_RATE) this.report()
    return true
  }

  private buses(first: number, count: number, pair0: number) {
    for (let k = 0; k < count; k += 2) {
      if (this.next.links[pair0 + k / 2]) this.bus(first + k, true)
      else {
        this.bus(first + k, false)
        this.bus(first + k + 1, false)
      }
    }
  }

  private report() {
    const nodes = new Float32Array(N_NODES * POINTS)
    this.nodes.forEach((n, k) => {
      nodes.set(n.peaks, k * POINTS)
      n.peaks.fill(0)
    })
    let wave: Float32Array | null = null
    if (this.next.rta >= 0) {
      wave = new Float32Array(RTA_SIZE)
      wave.set(this.wave.subarray(this.wavePos))
      wave.set(this.wave.subarray(0, this.wavePos), RTA_SIZE - this.wavePos)
    }
    this.port.postMessage({ t: 'meters', nodes, dyn1: this.pDyn[0].slice(), dyn2: this.pDyn[1].slice(), jacks: this.pJack.slice(), taps: this.pTaps.slice(), wave } satisfies Pm7Peaks)
    for (const p of this.pDyn) p.fill(1)
    this.pJack.fill(0)
    this.pTaps.fill(0)
    this.since = 0
  }
}

registerProcessor('pm7-mix', Pm7Processor)

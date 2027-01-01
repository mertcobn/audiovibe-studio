// AudioWorklet: the DM7's mixing engine (spec 2026-12-19-dm7-design.md §Ses), in the shared engine's
// AudioContext; a smaller copy of the X32's (x32Worklet.ts). Inputs: the engine's feeds (a source track
// after the head amp). The processing is the CL5's (eqDsp FilterStage, dynDsp Dynamics); the levels come
// from the main thread as linear gains (model/gains.ts), so this file only sums, filters and multiplies.
//
// Nodes: channels 0-119, MIX 120-167, STEREO L 168 / R 169, MATRIX 170-181. Channel: invert → HPF →
// LPF → Dynamics 1 → 4-band EQ → Dynamics 2, with the Premium inserts and the Delay at their points. A channel with no signal and nothing ringing costs nothing.
// Outputs: 0 = what the computer's speakers play (L, R), 1 = the stage subs (L, R), 2 = the listened Rio OUT jacks, one a
// channel, for the Rio output stage (engine rioOut.ts).
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { FilterStage, pass2 } from '@audiovibe/cl5/dsp/eqDsp'
import { Dynamics } from '@audiovibe/cl5/dsp/dynDsp'
import { Fx } from './fxRack'
import { makeInsert, type Insert } from './insert'
import { Tape } from './tape'
import { RtaBank } from './rta'
import { Loudness } from './loudness'
import { MONA_C, MONA_MC, MONB_C, MONB_MC, MONA_ML, MONA_MR, MONB_ML, MONB_MR, CUE_BL, CUE_BR, CUE_L, CUE_R, MATRIX0, MIX0, MIX_STRIDE, MONA_L, MONA_R, MONB_L, MONB_R, N_JACKS, N_MATRICES, N_MIXES, N_NODES, N_STRIPS, ST_L, ST_R, STB_L, STB_R, STRIP_STRIDE, CUE_POST, CUE_RAW, CUE_REC, TAP_FADER, TAP_POST, type CueBus, type Dm7Peaks, type Dm7Piece, type StripProc, type ToDm7Worklet, type WorkletGains } from './protocol'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: { inputs: number } }) => AudioWorkletProcessor): void
declare const sampleRate: number

const Q = 128

const METER_RATE = 30

/** The longest channel delay, ms (state.ts `ms`). */
const MAX_DELAY = 1000

class Strip {
  /** The signal at Pre Fader. */
  buf = new Float32Array(Q)
  /** After a delay at Post Fader, and after an insert at Post ON (both without the fader unless the insert took it); `buf` when there is neither. */
  post: Float32Array = this.buf
  end: Float32Array = this.buf
  private postBuf: Float32Array | null = null
  private endBuf: Float32Array | null = null
  /** Pre Filter, Pre DYN1, Pre Proc and Mid Proc, where a send or the Direct Out takes them. */
  taps: (Float32Array | null)[] = [null, null, null, null]
  hpf = new FilterStage(4)
  eq = new FilterStage(4)
  gate: Dynamics
  dyn: Dynamics
  invert = false
  live = false
  key1 = -1
  key2 = -1
  /** The Premium racks (or DaNSe) on the channel, in rack order. */
  prems: { run: Insert; key?: number }[] = []
  private ins = true
  private delay = 0
  private delayAt = 2
  private insAt = 2
  private line: Float32Array | null = null
  private at = 0
  /** Quanta the delay line still has to play out. */
  private left = 0
  private tmp = new Float32Array(Q)
  constructor(fs: number) {
    this.gate = new Dynamics(fs)
    this.dyn = new Dynamics(fs)
  }
  set(p: StripProc) {
    this.invert = p.invert
    this.hpf.set(p.pre, 1)
    this.eq.set(p.eq.bands, p.eq.gain)
    this.gate.set(p.gate)
    this.dyn.set(p.dyn)
    this.key1 = p.key1
    this.key2 = p.key2
    this.ins = p.ins
    this.delay = p.delay
    this.delayAt = p.delayAt ?? 2
    this.insAt = p.insAt ?? 2
    if (p.delay && !this.line) this.line = new Float32Array(Math.ceil((sampleRate * MAX_DELAY) / 1000 / Q + 1) * Q)
    if (!p.delay) this.line = null
  }
  /** Keeps the taps its sends and Direct Out take. */
  tap(points: number[] | null) {
    for (let k = 0; k < TAP_FADER; k++) this.taps[k] = points?.includes(k) ? (this.taps[k] ?? new Float32Array(Q)) : null
  }
  /** The signal at a point (protocol.ts TAP_*). */
  point(point: number): Float32Array {
    return point < TAP_FADER ? (this.taps[point] ?? this.buf) : point === TAP_FADER ? this.buf : point === TAP_POST ? this.post : this.end
  }
  /** Nothing to play. */
  clear() {
    this.buf.fill(0)
    this.postBuf?.fill(0)
    this.endBuf?.fill(0)
    for (const t of this.taps) t?.fill(0)
  }
  /** `g0`, `g1`: the level into an insert after [ON], ramped over the quantum (null: no such insert). */
  run(k1: Float32Array | null, k2: Float32Array | null, keyOf: (node: number) => Float32Array | null, g0: number | null = null, g1: number | null = null) {
    const b = this.buf
    const { taps } = this
    if (this.invert) for (let i = 0; i < Q; i++) b[i] = -b[i]
    // at one point the insert comes before the delay, and both before the tap (data sheet, block diagram)
    if (this.insAt === 0) this.runInserts(b, keyOf)
    if (this.delayAt === 0) this.runDelay(b)
    taps[0]?.set(b)
    if (!this.hpf.passThrough) this.hpf.process(b, b, Q)
    if (this.insAt === 1) this.runInserts(b, keyOf)
    if (this.delayAt === 1) this.runDelay(b)
    taps[1]?.set(b)
    if (this.gate.active) this.gate.process(b, k1 ?? b, b, Q)
    taps[2]?.set(b)
    if (!this.eq.passThrough) this.eq.process(b, b, Q)
    taps[3]?.set(b)
    if (this.dyn.active) this.dyn.process(b, k2 ?? b, b, Q)
    if (this.insAt === 2) this.runInserts(b, keyOf)
    if (this.delayAt === 2) this.runDelay(b)
    this.post = b
    if (this.delayAt === 3 && this.line) {
      this.post = this.postBuf ??= new Float32Array(Q)
      this.post.set(b)
      this.runDelay(this.post)
    }
    this.end = this.post
    if (this.insAt === 3 && g1 !== null) {
      this.end = this.endBuf ??= new Float32Array(Q)
      this.end.fill(0)
      addTo(this.end, this.post, g0 ?? g1, g1)
      this.runInserts(this.end, keyOf)
    }
  }
  private runInserts(b: Float32Array, keyOf: (node: number) => Float32Array | null) {
    for (const { run: p, key } of this.prems) {
      if (!this.ins) { if (key !== undefined) p.heard?.fill(0); continue }
      if (key !== undefined) p.key = key >= 0 ? keyOf(key) : null
      p.process(b, this.tmp, Q)
      b.set(this.tmp)
    }
  }
  private runDelay(b: Float32Array) {
    const l = this.line
    if (!l) return
    if (peak(b) > 1e-7) this.left = Math.ceil(this.delay / Q) + 1
    else if (this.left) this.left--
    l.set(b, this.at)
    for (let i = 0; i < Q; i++) b[i] = l[(this.at + i - this.delay + l.length) % l.length]
    this.at = (this.at + Q) % l.length
  }
  ringing(): boolean {
    return this.hpf.ringing || this.eq.ringing || (!!this.line && this.left > 0)
  }
}

/** The delay of an output port. */
class OutLine {
  private line = new Float32Array(Math.ceil((sampleRate * MAX_DELAY) / 1000 / Q + 1) * Q)
  private at = 0
  run(b: Float32Array, delay: number) {
    const l = this.line
    l.set(b, this.at)
    for (let i = 0; i < Q; i++) b[i] = l[(this.at + i - delay + l.length) % l.length]
    this.at = (this.at + Q) % l.length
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
  if (g0 === g1) {
    for (let i = 0; i < Q; i++) dst[i] += src[i] * g1
    return
  }
  const d = (g1 - g0) / Q
  for (let i = 0; i < Q; i++) dst[i] += src[i] * (g0 + d * i)
}

const EMPTY_GAINS = (): WorkletGains => ({
  strips: Array<number>(N_STRIPS * STRIP_STRIDE).fill(0),
  mixes: Array<number>(N_MIXES * MIX_STRIDE).fill(0),
  stereo: Array<number>(2 + N_MATRICES).fill(0),
  stereoB: [0, 0, 0],
  matrices: Array<number>(N_MATRICES).fill(0),
  jacks: Array<number>(N_JACKS).fill(-1),
  phones: 0,
  mon: { srcsA: [ST_L, ST_R], srcsB: [], sel: 0, outA: 1, outB: 1, dims: [1, 1], stbCentre: false,
    bus: [0, 1].map(() => ({ delay: 0, mode: 'LCR', center: true, cueInt: true, comm: true, ins: true })), ph: { cueInt: true, comm: true, center: true, monPre: false, cuePre: false, ins: true },
    cueA: { src: [], level: 1, mono: false }, cueB: { src: [], level: 0, mono: false } },
  direct: Array<number>(N_STRIPS).fill(0),
  points: Array<null>(N_STRIPS).fill(null),
  post: Array<null>(N_STRIPS).fill(null),
  osc: { gain: 0, gain2: 0, type: 0, freq: 1000, freq2: 1000, nodes: [], chs: [], mon: 0, hpf: 0, lpf: 0, width: 0.1, interval: 1 },
  tb: { gain: 0, src: 0, nodes: [], jacks: Array<number>(N_JACKS).fill(0), hpf: 0, dim: 1 },
  comm: { gain: 0, hpf: 0 },
  sub: Array<number>(N_NODES - N_STRIPS).fill(0),
  rec: { inputs: [ST_L, ST_R], inGain: 1, outs: [-1, -1], outGain: 1 },
  rta: -1,
  out: { gain: Array<number>(N_JACKS).fill(1), ms: Array<number>(N_JACKS).fill(0) },
})

/** The TALKBACK jack with no microphone: a test voice, pink-ish noise in syllables (about 4 a second). */
class TbVoice {
  buf = new Float32Array(Q)
  private lp = 0
  private bp = 0
  private t = 0
  run() {
    const o = this.buf
    for (let i = 0; i < Q; i++) {
      const w = Math.random() * 2 - 1
      this.lp += 0.25 * (w - this.lp)
      this.bp += 0.02 * (this.lp - this.bp)
      const env = Math.pow(Math.max(0, Math.sin((2 * Math.PI * 4 * this.t) / sampleRate)), 2)
      o[i] = (this.lp - this.bp) * env * 1.6
      this.t++
    }
    if (this.t > sampleRate * 100) this.t = 0
  }
}

/** OSCILLATOR (RM p.239-241): a sine for the odd (`buf`) and the even (`buf2`) side, or pink noise (Paul Kellet's filter) with its HPF
 * and LPF, all the time or in bursts. */
class Osc {
  buf = new Float32Array(Q)
  buf2 = new Float32Array(Q)
  private ph = [0, 0]
  private b = [0, 0, 0, 0, 0, 0, 0]
  private cut = new FilterStage(2)
  private cutKey = ''
  /** Samples into the burst and its silence. */
  private t = 0
  private sine(o: Float32Array, k: number, freq: number, gain: number) {
    const d = (2 * Math.PI * freq) / sampleRate
    for (let i = 0; i < Q; i++) {
      o[i] = Math.sin(this.ph[k]) * gain
      this.ph[k] += d
    }
    this.ph[k] %= 2 * Math.PI
  }
  run(p: WorkletGains['osc'], old: WorkletGains['osc']) {
    const o = this.buf
    if (p.type === 0) {
      this.t = 0
      this.sine(o, 0, p.freq, 1)
      this.sine(this.buf2, 1, p.freq2, 1)
    } else {
      const b = this.b
      for (let i = 0; i < Q; i++) {
        const w = Math.random() * 2 - 1
        b[0] = 0.99886 * b[0] + w * 0.0555179
        b[1] = 0.99332 * b[1] + w * 0.0750759
        b[2] = 0.969 * b[2] + w * 0.153852
        b[3] = 0.8665 * b[3] + w * 0.3104856
        b[4] = 0.55 * b[4] + w * 0.5329522
        b[5] = -0.7616 * b[5] - w * 0.016898
        o[i] = (b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362) * 0.11
        b[6] = w * 0.115926
      }
      const key = `${p.hpf} ${p.lpf}`
      if (key !== this.cutKey) {
        this.cutKey = key
        this.cut.set([...(p.hpf ? [pass2(sampleRate, p.hpf, true)] : []), ...(p.lpf ? [pass2(sampleRate, p.lpf, false)] : [])], 1)
      }
      if (!this.cut.passThrough) this.cut.process(o, o, Q)
      if (p.type === 2) {
        const on = p.width * sampleRate
        const all = on + p.interval * sampleRate
        for (let i = 0; i < Q; i++) {
          if (this.t >= on) o[i] = 0
          this.t = (this.t + 1) % all
        }
      }
      this.buf2.set(o)
    }
    for (let i = 0; i < Q; i++) {
      o[i] *= old.gain + ((p.gain - old.gain) * i) / Q
      this.buf2[i] *= old.gain2 + ((p.gain2 - old.gain2) * i) / Q
    }
  }
}

/** An input to TALKBACK or COMM: its feeds or the test voice, through its HPF, at its gain. */
class Talk {
  buf = new Float32Array(Q)
  private cut = new FilterStage(1)
  private hz = 0
  run(src: Float32Array, g0: number, g1: number, hpf: number) {
    if (hpf !== this.hz) this.cut.set(hpf ? [pass2(sampleRate, hpf, true)] : [], 1)
    this.hz = hpf
    this.buf.fill(0)
    if (!this.cut.passThrough) this.cut.process(src, src, Q)
    addTo(this.buf, src, g0, g1)
    // a microphone turned far up clips
    for (let i = 0; i < Q; i++) this.buf[i] = Math.max(-1, Math.min(1, this.buf[i]))
  }
}

const bufs = (n: number) => Array.from({ length: n }, () => new Float32Array(Q))

/** MONITOR A or B: L, R, C before and after its delay and at its output, and its CUE (L, R) before and after the same delay. */
class MonitorBus {
  pre = bufs(3)
  cue = bufs(2)
  out = bufs(3)
  post: Float32Array[] = this.pre
  cuePost: Float32Array[] = this.cue
  private late: Float32Array[] | null = null
  private lines: Float32Array[] = []
  private at = 0
  /** `ms` 0: no delay, nothing kept. */
  delay(ms: number) {
    const n = Math.round((ms * sampleRate) / 1000)
    if (!n) {
      this.late = null
      this.lines = []
      this.post = this.pre
      this.cuePost = this.cue
      return
    }
    if (!this.late) {
      this.late = bufs(5)
      this.lines = this.late.map(() => new Float32Array(Math.ceil((sampleRate * MAX_DELAY) / 1000 / Q + 1) * Q))
      this.post = this.late.slice(0, 3)
      this.cuePost = this.late.slice(3)
    }
    const len = this.lines[0].length
    ;[...this.pre, ...this.cue].forEach((x, k) => {
      const l = this.lines[k]
      const o = this.late![k]
      l.set(x, this.at)
      for (let i = 0; i < Q; i++) o[i] = l[(this.at + i - n + len) % len]
    })
    this.at = (this.at + Q) % len
  }
}

class Dm7Processor extends AudioWorkletProcessor {
  private strips: Strip[]
  /** MIX, STEREO and MATRIX sums. */
  private bufs = Array.from({ length: N_NODES - N_STRIPS }, () => new Float32Array(Q))
  private map: number[][] = []
  /** The gain of each feed of `map`. */
  private feedGains: number[][] = []
  /** Delays of the output ports that have one. */
  private outLines = new Map<number, OutLine>()
  private cur: WorkletGains = EMPTY_GAINS()
  private next: WorkletGains = EMPTY_GAINS()
  private hear: 'phones' | 'stage' = 'phones'
  private rows = [new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS)]
  /** The Rio output stage: each channel of output 2 as a row over the jacks (only the rows with something in them). */
  private stage: [number, Float32Array][] = []
  private outL = new Float32Array(Q)
  private outR = new Float32Array(Q)
  /** STEREO B after its fader. */
  private outBL = new Float32Array(Q)
  private outBR = new Float32Array(Q)
  private osc = new Osc()
  private fx: (Fx | null)[] = []
  private fxIn = new Float32Array(Q)
  /** Per channel, the FX output it takes (L = 2r), -1 none. */
  private returns: number[] = []
  private tbVoice = new TbVoice()
  private tb = new Talk()
  private comm = new Talk()
  private tmp = new Float32Array(Q)
  /** Channels a CUE hears before their filters. */
  private raw = new Map<number, Float32Array>()
  private tape = new Tape(Q, (l, r) => this.port.postMessage({ t: 'piece', l, r, end: false } satisfies Dm7Piece))
  private tapeIn = [new Float32Array(Q), new Float32Array(Q)]
  private tapeEnded = false
  /** MIX outputs of the last quantum that a plug-in's Key In takes, by node. */
  private mixOut = new Map<number, Float32Array>()
  private plugKey = (k: number) => this.mixOut.get(k) ?? this.keyOf(k < N_STRIPS ? k : -1)
  /** The Premium racks by number, kept while their type stays. */
  private prems = new Map<number, { type: string; run: Insert }>()
  /** GEQ per node (STEREO: ST_L, run on both sides). */
  private geq = new Map<number, FilterStage[]>()
  private phL = new Float32Array(Q)
  private phR = new Float32Array(Q)
  private monitors = [new MonitorBus(), new MonitorBus()]
  /** The Premium racks on MONITOR A L/R/C, B L/R/C and PHONES L/R (model/rack.ts MON_INSERTS), in rack order. */
  /** The plug-ins with a Key In. */
  private keyed: Insert[] = []
  private monPrems: { run: Insert; key?: number }[][] = Array.from({ length: 8 }, () => [])
  private pCue = [0, 0, 0, 0]
  private pTalk = [0, 0]
  private pOsc = [0, 0]
  private pRec = [0, 0, 0, 0]
  private pMon = [0, 0, 0, 0, 0, 0]
  private loud = new Loudness(sampleRate)
  private jackBufs = Array.from({ length: N_JACKS }, () => new Float32Array(Q))
  private pIn = new Float32Array(N_STRIPS)
  private pNode = new Float32Array(N_NODES)
  private pGate = new Float32Array(N_STRIPS).fill(1)
  private pComp = new Float32Array(N_STRIPS).fill(1)
  private pJack = new Float32Array(N_JACKS)
  private pSt = [0, 0]
  private since = 0
  private rta: RtaBank
  private rtaCh = -1
  private rtaOut: number[] = []

  constructor(options: { processorOptions: { inputs: number } }) {
    super()
    void options
    this.strips = Array.from({ length: N_STRIPS }, () => new Strip(sampleRate))
    this.rta = new RtaBank(sampleRate)
    this.port.onmessage = (e: MessageEvent<ToDm7Worklet>) => this.receive(e.data)
  }

  private receive(m: ToDm7Worklet) {
    switch (m.t) {
      case 'inputs':
        this.map = m.map.map((l) => l.slice())
        this.feedGains = m.map.map((l, r) => l.map((_, k) => m.gains?.[r]?.[k] ?? 1))
        break
      case 'proc':
        m.strips.forEach((p, k) => p && this.strips[k]?.set(p))
        break
      case 'gains':
        this.next = m.gains
        this.strips.forEach((n, k) => n.tap(m.gains.points[k]))
        {
          const raw = [...m.gains.mon.cueA.src, ...m.gains.mon.cueB.src].flatMap((k, i) => (i % 3 === 0 && k >= CUE_RAW && k < CUE_REC ? [k - CUE_RAW] : []))
          this.raw = new Map(raw.map((k) => [k, this.raw.get(k) ?? new Float32Array(Q)]))
        }
        break
      case 'rack':
        this.fx = m.fx.map((f, k) => {
          if (!f) return null
          const x = this.fx[k] ?? new Fx(sampleRate)
          x.set(f.run)
          x.src = f.src
          x.ret = f.ret
          return x
        })
        this.returns = m.returns.slice()
        for (const st of this.strips) st.prems = []
        this.monPrems = this.monPrems.map(() => [])
        this.keyed = []
        for (const k of this.mixOut.keys()) if (!m.premium.some((p) => p?.key === k)) this.mixOut.delete(k)
        m.premium.forEach((p, k) => {
          if (!p) {
            this.prems.delete(k)
            return
          }
          let x = this.prems.get(k)
          if (!x || x.type !== p.type) this.prems.set(k, (x = { type: p.type, run: makeInsert(p.type, sampleRate) }))
          x.run.configure(p.params)
          ;(p.ch < N_STRIPS ? this.strips[p.ch].prems : this.monPrems[p.ch - N_STRIPS])?.push({ run: x.run, key: p.key })
          if (p.key !== undefined) this.keyed.push(x.run)
          if (p.key !== undefined && p.key >= MIX0 && p.key < ST_L && !this.mixOut.has(p.key)) this.mixOut.set(p.key, new Float32Array(Q))
        })
        {
          const next = new Map<number, FilterStage[]>()
          for (const g of m.geq) {
            const old = this.geq.get(g.node)
            const stages = old ?? [new FilterStage(31), new FilterStage(31)]
            for (const f of stages) f.set(g.biquads, g.gain)
            next.set(g.node, stages)
          }
          this.geq = next
        }
        break
      case 'tape': {
        const { tape } = this
        if (m.song !== undefined) { tape.load(m.song); this.tapeEnded = false }
        if (m.pos !== undefined) tape.pos = Math.max(0, Math.round(m.pos))
        if (m.play !== undefined) tape.playing = m.play
        if (m.record === false && tape.recording) {
          tape.flush()
          this.port.postMessage({ t: 'piece', l: new Float32Array(0), r: new Float32Array(0), end: true } satisfies Dm7Piece)
        }
        if (m.record !== undefined) tape.recording = m.record
        break
      }
      case 'listen':
        this.hear = m.hear
        m.rows.forEach((r, k) => {
          this.rows[k].fill(0)
          this.rows[k].set(r.slice(0, N_JACKS))
        })
        this.stage = (m.stage ?? []).flatMap((r, k): [number, Float32Array][] => (r.some((g) => g !== 0) ? [[k, rowOf(r, N_JACKS)]] : []))
        break
    }
  }

  private node(k: number): Float32Array {
    return this.bufs[k - N_STRIPS]
  }

  private meter(k: number, b: Float32Array) {
    const p = peak(b)
    if (p > this.pNode[k]) this.pNode[k] = p
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const a = this.cur
    const b = this.next
    for (const x of this.bufs) x.fill(0)
    const L = this.node(ST_L)
    const R = this.node(ST_R)
    const BL = this.node(STB_L)
    const BR = this.node(STB_R)
    if (b.rta !== this.rtaCh) {
      this.rtaCh = b.rta
      this.rta.reset()
    }
    if (this.tape.play()) this.tapeEnded = true
    const back = this.tape.out
    for (const k of [0, 1]) {
      if (b.rec.outGain !== 1) for (let i = 0; i < Q; i++) back[k][i] *= b.rec.outGain
      this.pRec[2 + k] = Math.max(this.pRec[2 + k], peak(back[k]))
    }
    const osc = b.osc.gain > 0 || a.osc.gain > 0 || b.osc.gain2 > 0 || a.osc.gain2 > 0
    if (osc) {
      this.osc.run(b.osc, a.osc)
      this.pOsc = [Math.max(this.pOsc[0], peak(this.osc.buf)), Math.max(this.pOsc[1], peak(this.osc.buf2))]
    }
    for (let s = 0; s < N_STRIPS; s++) {
      const n = this.strips[s]
      const src = this.map[s]
      let has = false
      n.clear()
      // the RECORDER's playback plays in place of the channel's Input A
      const tape = this.tape.playing ? b.rec.outs.indexOf(s) : -1
      if (tape >= 0) { has = true; n.buf.set(back[tape]) }
      else if (src) for (let f = 0; f < src.length; f++) {
        const x = inputs[src[f]]?.[0]
        if (!x) continue
        has = true
        const g = this.feedGains[s][f]
        for (let j = 0; j < Q; j++) n.buf[j] += x[j] * g
      }
      // an FX return: the rack's output of the last quantum
      const r = this.returns[s] ?? -1
      const fx = r >= 0 ? this.fx[r >> 1] : null
      if (fx) {
        has = true
        const o = r & 1 ? fx.outR : fx.outL
        for (let j = 0; j < Q; j++) n.buf[j] += o[j] * fx.ret
      }
      if (osc && b.osc.chs.includes(s)) {
        has = true
        addTo(n.buf, s & 1 ? this.osc.buf2 : this.osc.buf, 1, 1)
      }
      // a plug-in's KEY IN CUE may listen to another channel
      if (!has && !n.live && !n.prems.some((p) => p.key !== undefined && p.run.heard)) continue
      this.raw.get(s)?.set(n.buf)
      const pin = peak(n.buf)
      if (pin > this.pIn[s]) this.pIn[s] = pin
      n.run(this.keyOf(n.key1), this.keyOf(n.key2), this.plugKey, a.post[s], b.post[s])
      if (s === this.rtaCh) this.rta.process(n.buf, Q)
      n.live = has || n.ringing()
      this.meter(s, n.buf)
      if (n.gate.active) this.pGate[s] = Math.min(this.pGate[s], n.gate.takeGr())
      if (n.dyn.active) this.pComp[s] = Math.min(this.pComp[s], n.dyn.takeGr())
      const o = s * STRIP_STRIDE
      const end = n.end
      const pt = b.points[s]
      addTo(L, end, a.strips[o], b.strips[o])
      addTo(R, end, a.strips[o + 1], b.strips[o + 1])
      for (let k = 0; k < N_MIXES; k++) addTo(this.node(MIX0 + k), pt ? n.point(pt[k]) : n.buf, a.strips[o + 2 + k], b.strips[o + 2 + k])
      if (a.strips[o + 2 + N_MIXES] || b.strips[o + 2 + N_MIXES] || a.strips[o + 3 + N_MIXES] || b.strips[o + 3 + N_MIXES]) {
        addTo(BL, end, a.strips[o + 2 + N_MIXES], b.strips[o + 2 + N_MIXES])
        addTo(BR, end, a.strips[o + 3 + N_MIXES], b.strips[o + 3 + N_MIXES])
      }
      for (let x = 0; x < N_MATRICES; x++) addTo(this.node(MATRIX0 + x), pt ? n.point(pt[N_MIXES + x]) : n.buf, a.strips[o + 4 + N_MIXES + x], b.strips[o + 4 + N_MIXES + x])
    }
    for (const [k] of b.sub.entries()) {
      // Sub In: a port that joins the bus
      if (!b.sub[k] && !a.sub[k]) continue
      const row = N_STRIPS + 2 + k
      for (const [f, i] of (this.map[row] ?? []).entries()) { const x = inputs[i]?.[0]; const g = this.feedGains[row][f]; if (x) addTo(this.bufs[k], x, a.sub[k] * g, b.sub[k] * g) }
    }
    // odd buses and left sides take the odd signal, even ones and right sides the even
    if (osc) for (const k of b.osc.nodes) addTo(this.node(k), k & 1 ? this.osc.buf2 : this.osc.buf, 1, 1)
    const talk = b.tb.gain > 0 || a.tb.gain > 0
    if (talk) {
      if (b.tb.src > 0) this.feed(inputs, N_STRIPS)
      else {
        this.tbVoice.run()
        this.tmp.set(this.tbVoice.buf)
      }
      this.tb.run(this.tmp, a.tb.gain, b.tb.gain, b.tb.hpf)
      this.pTalk[0] = Math.max(this.pTalk[0], peak(this.tb.buf))
      for (const k of b.tb.nodes) {
        const n = this.node(k)
        // Dimmer For Buses: what the bus already carries
        if (a.tb.dim !== 1 || b.tb.dim !== 1) for (let i = 0; i < Q; i++) n[i] *= a.tb.dim + ((b.tb.dim - a.tb.dim) * i) / Q
        addTo(n, this.tb.buf, 1, 1)
      }
    }
    const comm = b.comm.gain > 0 || a.comm.gain > 0
    if (comm) {
      this.feed(inputs, N_STRIPS + 1)
      this.comm.run(this.tmp, a.comm.gain, b.comm.gain, b.comm.hpf)
      this.pTalk[1] = Math.max(this.pTalk[1], peak(this.comm.buf))
    }
    for (let k = 0; k < N_MIXES; k++) {
      const m = this.node(MIX0 + k)
      const eq = this.geq.get(MIX0 + k)
      if (eq) eq[0].process(m, m, Q)
      this.meter(MIX0 + k, m)
      const o = k * MIX_STRIDE
      addTo(L, m, a.mixes[o], b.mixes[o])
      addTo(R, m, a.mixes[o + 1], b.mixes[o + 1])
      for (let x = 0; x < N_MATRICES; x++) addTo(this.node(MATRIX0 + x), m, a.mixes[o + 3 + x], b.mixes[o + 3 + x])
      addTo(BL, m, a.mixes[o + 3 + N_MATRICES], b.mixes[o + 3 + N_MATRICES])
      addTo(BR, m, a.mixes[o + 4 + N_MATRICES], b.mixes[o + 4 + N_MATRICES])
    }
    for (const [k, x] of this.mixOut) {
      const o = (k - MIX0) * MIX_STRIDE + 2
      x.fill(0)
      addTo(x, this.node(k), a.mixes[o], b.mixes[o])
    }
    // FX racks: fed from their MIX (after its fader); their outputs come back next quantum through the
    // input channels patched to them (RM p.349 FOR SEND RETURN)
    for (const f of this.fx) {
      if (!f) continue
      this.fxIn.fill(0)
      const o = f.src * MIX_STRIDE
      addTo(this.fxIn, this.node(MIX0 + f.src), a.mixes[o + 2], b.mixes[o + 2])
      f.run(this.fxIn, peak(this.fxIn) < 1e-7)
    }
    const stEq = this.geq.get(ST_L)
    if (stEq) {
      stEq[0].process(L, L, Q)
      stEq[1].process(R, R, Q)
    }
    this.meter(ST_L, L)
    this.meter(ST_R, R)
    this.outL.fill(0)
    this.outR.fill(0)
    addTo(this.outL, L, a.stereo[0], b.stereo[0])
    addTo(this.outR, R, a.stereo[1], b.stereo[1])
    // STEREO B: set to MONO, both sides carry (L + R) / 2
    if (b.stereoB[2]) {
      for (let i = 0; i < Q; i++) BL[i] = BR[i] = (BL[i] + BR[i]) / 2
    }
    this.meter(STB_L, BL)
    this.meter(STB_R, BR)
    this.outBL.fill(0)
    this.outBR.fill(0)
    addTo(this.outBL, BL, a.stereoB[0], b.stereoB[0])
    addTo(this.outBR, BR, a.stereoB[1], b.stereoB[1])
    for (let x = 0; x < N_MATRICES; x++) {
      const g0 = a.stereo[2 + x] * Math.SQRT1_2
      const g1 = b.stereo[2 + x] * Math.SQRT1_2
      addTo(this.node(MATRIX0 + x), L, g0, g1)
      addTo(this.node(MATRIX0 + x), R, g0, g1)
      const eq = this.geq.get(MATRIX0 + x)
      if (eq) eq[0].process(this.node(MATRIX0 + x), this.node(MATRIX0 + x), Q)
      this.meter(MATRIX0 + x, this.node(MATRIX0 + x))
    }
    const pl = peak(this.outL)
    const pr = peak(this.outR)
    if (pl > this.pSt[0]) this.pSt[0] = pl
    if (pr > this.pSt[1]) this.pSt[1] = pr
    const o0 = outputs[0]
    const o1 = outputs[1]
    this.loud.process(this.outL, this.outR)
    {
      // the RECORDER's input: its two nodes after their faders
      const { inputs: recIn, inGain } = b.rec
      this.tapeIn.forEach((x, k) => {
        x.fill(0)
        const [g, src] = this.tapOf(b, recIn[k])
        if (src) addTo(x, src, g * inGain, g * inGain)
        this.pRec[k] = Math.max(this.pRec[k], peak(x))
      })
      this.tape.record(this.tapeIn[0], this.tapeIn[1])
      // CUE A, CUE B, MONITOR A and B (each from its DEFINE, post fader), then the PHONES (data sheet, block diagram)
      const m = b.mon
      const M = this.monitors
      this.sumCue(m.cueA, M[0].cue[0], M[0].cue[1], 0)
      this.sumCue(m.cueB, M[1].cue[0], M[1].cue[1], 2)
      // KEY IN CUE of a plug-in goes to CUE A, until a [CUE] key is pressed
      let plug = false
      if (!m.cueA.src.length) for (const run of this.keyed) if (run.heard) {
        plug = true
        for (const x of M[0].cue) addTo(x, run.heard, 1, 1)
      }
      const cued = [plug || m.cueA.src.length > 0, m.cueB.src.length > 0]
      const cueBus = [m.cueA, m.cueB]
      M.forEach((o, k) => {
        const set = m.bus[k]
        this.sumMonitor(b, k ? m.srcsB : m.srcsA, o.pre)
        if (osc && b.osc.mon) { addTo(o.pre[0], this.osc.buf, 1, 1); addTo(o.pre[1], this.osc.buf2, 1, 1) }
        o.delay(set.delay)
        // CUE Interrupt: the cue in place of the monitor
        const [l, r, c] = o.out
        o.out.forEach((x, n) => {
          x.fill(0)
          if (!(set.cueInt && cued[k])) x.set(o.post[n])
          else if (n < 2) addTo(x, o.cuePost[n], cueBus[k].level, cueBus[k].level)
          this.pMon[k * 3 + n] = Math.max(this.pMon[k * 3 + n], peak(x))
        })
        if (!set.center) c.fill(0)
        if (set.mode !== 'LCR') {
          for (let i = 0; i < Q; i++) {
            const mid = c[i] * Math.SQRT1_2
            if (set.mode === 'MONO') l[i] = r[i] = (l[i] + r[i]) * Math.SQRT1_2 + mid
            else { l[i] += mid; r[i] += mid }
          }
          c.fill(0)
        }
        if (set.ins) o.out.forEach((x, n) => this.runInserts(k * 3 + n, x))
        const [d0, d1] = [a.mon.dims[k], m.dims[k]]
        if (d0 !== 1 || d1 !== 1) for (const x of o.out) for (let i = 0; i < Q; i++) x[i] *= d0 + ((d1 - d0) * i) / Q
        if (comm && set.comm) { addTo(l, this.comm.buf, 1, 1); addTo(r, this.comm.buf, 1, 1) }
      })
      // the PHONES hear the selected monitor's cue while something is cued (else the other's), else the monitor; neither the
      // dimmer nor Out Mode is in their path
      const at = cued[m.sel] ? m.sel : 1 - m.sel
      const ph = [this.phL, this.phR]
      const from = m.ph.monPre ? M[m.sel].pre : M[m.sel].post
      ph.forEach((x, n) => {
        x.fill(0)
        if (m.ph.cueInt && cued[at]) addTo(x, (m.ph.cuePre ? M[at].cue : M[at].cuePost)[n], cueBus[at].level, cueBus[at].level)
        else {
          x.set(from[n])
          if (m.ph.center) addTo(x, from[2], Math.SQRT1_2, Math.SQRT1_2)
        }
        if (comm && m.ph.comm) addTo(x, this.comm.buf, 1, 1)
        if (m.ph.ins) this.runInserts(6 + n, x)
      })
    }
    for (let j = 0; j < N_JACKS; j++) {
      const buf = this.jackBufs[j]
      buf.fill(0)
      const s1 = b.jacks[j]
      if (s1 >= 0) {
        const [g1, src] = this.tapOf(b, s1)
        const g0 = a.jacks[j] === s1 ? this.tapOf(a, s1)[0] : g1
        if (src) addTo(buf, src, g0, g1)
      }
      if (talk && b.tb.jacks[j]) addTo(buf, this.tb.buf, 1, 1)
      const [o0g, o1g] = [a.out.gain[j], b.out.gain[j]]
      if (o0g !== 1 || o1g !== 1) for (let i = 0; i < Q; i++) buf[i] *= o0g + ((o1g - o0g) * (i + 1)) / Q
      if (b.out.ms[j] > 0) {
        let l = this.outLines.get(j)
        if (!l) this.outLines.set(j, (l = new OutLine()))
        l.run(buf, Math.round((b.out.ms[j] * sampleRate) / 1000))
      } else this.outLines.delete(j)
      const p = peak(buf)
      if (p > this.pJack[j]) this.pJack[j] = p
    }
    if (this.hear === 'phones') {
      if (o0[0]) addTo(o0[0], this.phL, a.phones, b.phones)
      if (o0[1]) addTo(o0[1], this.phR, a.phones, b.phones)
    } else {
      const targets = [o0[0], o0[1], o1?.[0], o1?.[1]]
      targets.forEach((t, r) => {
        if (!t) return
        const row = this.rows[r]
        for (let j = 0; j < N_JACKS; j++) if (row[j] !== 0) addTo(t, this.jackBufs[j], row[j], row[j])
      })
    }
    // the Rio OUT jacks the Rio output stage carries, whatever the speakers play
    for (const [k, row] of this.stage) {
      const t = outputs[2]?.[k]
      if (t) for (let j = 0; j < N_JACKS; j++) if (row[j] !== 0) addTo(t, this.jackBufs[j], row[j], row[j])
    }
    this.cur = b
    this.since += Q
    if (this.since >= sampleRate / METER_RATE) this.report()
    return true
  }

  /** The signal that triggers a channel's dynamics: another channel's (of the last quantum when it comes later), null its own. */
  private keyOf(ch: number): Float32Array | null {
    return ch >= 0 ? this.strips[ch].buf : null
  }

  /** The feeds of row `row` of the inputs map, summed into `tmp`. */
  private feed(inputs: Float32Array[][], row: number): void {
    this.tmp.fill(0)
    for (const [f, i] of (this.map[row] ?? []).entries()) {
      const x = inputs[i]?.[0]
      const g = this.feedGains[row][f]
      if (x) addTo(this.tmp, x, g, g)
    }
  }

  /** A CUE bus before its level; its peaks go to `pCue[at]` and the next. */
  private sumCue(c: CueBus, l: Float32Array, r: Float32Array, at: number): void {
    l.fill(0)
    r.fill(0)
    for (let i = 0; i < c.src.length; i += 3) {
      const k = c.src[i]
      const x = k >= CUE_POST ? this.strips[k - CUE_POST].end : k >= CUE_REC ? (k < CUE_REC + 2 ? this.tapeIn[k - CUE_REC] : this.tape.out[k - CUE_REC - 2]) : k >= CUE_RAW ? this.raw.get(k - CUE_RAW) : k < N_STRIPS ? this.strips[k].buf : this.node(k)
      if (!x) continue
      addTo(l, x, c.src[i + 1], c.src[i + 1])
      addTo(r, x, c.src[i + 2], c.src[i + 2])
    }
    if (c.mono) for (let i = 0; i < Q; i++) l[i] = r[i] = (l[i] + r[i]) / 2
    this.pCue[at] = Math.max(this.pCue[at], peak(l) * c.level)
    this.pCue[at + 1] = Math.max(this.pCue[at + 1], peak(r) * c.level)
  }

  /** The plug-ins on a monitor or phones side. */
  private runInserts(at: number, x: Float32Array): void {
    for (const { run, key } of this.monPrems[at]) {
      if (key !== undefined) run.key = key >= 0 ? this.plugKey(key) : null
      run.process(x, this.tmp, Q)
      x.set(this.tmp)
    }
  }

  /** A MONITOR bus: its DEFINE's outputs, post fader; L nodes left, R nodes right, the others both; STEREO B set to MONO is the centre. */
  private sumMonitor(b: WorkletGains, srcs: number[], [ml, mr, mc]: Float32Array[]): void {
    for (const x of [ml, mr, mc]) x.fill(0)
    const centre = b.mon.stbCentre ? srcs.find((k) => k === STB_L || k === STB_R) : undefined
    for (const k of srcs) {
      if (centre !== undefined && (k === STB_L || k === STB_R)) {
        if (k === centre) addTo(mc, k === STB_L ? this.outBL : this.outBR, 1, 1)
        continue
      }
      const [g, src] = this.tapOf(b, k)
      if (!src) continue
      if (k !== ST_R && k !== STB_R) addTo(ml, src, g, g)
      if (k !== ST_L && k !== STB_L) addTo(mr, src, g, g)
    }
  }

  /** The gain and signal of a jack's source: a MIX, STEREO or MATRIX output, MONITOR A/B or CUE A. */
  private tapOf(g: WorkletGains, k: number): [number, Float32Array | null] {
    if (k >= 0 && k < N_STRIPS) return [g.direct[k], this.strips[k].point(g.points[k]?.[N_MIXES + N_MATRICES] ?? TAP_FADER)]
    if (k >= MIX0 && k < ST_L) return [g.mixes[(k - MIX0) * MIX_STRIDE + 2], this.node(k)]
    if (k === ST_L) return [1, this.outL]
    if (k === ST_R) return [1, this.outR]
    if (k === STB_L) return [1, this.outBL]
    if (k === STB_R) return [1, this.outBR]
    if (k >= MATRIX0 && k < MATRIX0 + N_MATRICES) return [g.matrices[k - MATRIX0], this.node(k)]
    const [A, B] = this.monitors
    if (k === CUE_L || k === CUE_R) return [g.mon.cueA.level, A.cuePost[k - CUE_L]]
    if (k === CUE_BL || k === CUE_BR) return [g.mon.cueB.level, B.cuePost[k - CUE_BL]]
    const a = [MONA_L, MONA_R, MONA_C].indexOf(k)
    if (a >= 0) return [g.mon.outA, A.out[a]]
    const b = [MONB_L, MONB_R, MONB_C].indexOf(k)
    if (b >= 0) return [g.mon.outB, B.out[b]]
    const am = [MONA_ML, MONA_MR, MONA_MC].indexOf(k)
    if (am >= 0) return [1, A.pre[am]]
    const bm = [MONB_ML, MONB_MR, MONB_MC].indexOf(k)
    return bm >= 0 ? [1, B.pre[bm]] : [0, null]
  }

  private report() {
    this.port.postMessage({
      t: 'meters',
      stripIn: Array.from(this.pIn),
      nodes: Array.from(this.pNode),
      gate: Array.from(this.pGate),
      comp: Array.from(this.pComp),
      jacks: Array.from(this.pJack),
      stereo: [this.pSt[0], this.pSt[1]],
      cue: [this.pCue[0], this.pCue[1]],
      cueB: [this.pCue[2], this.pCue[3]],
      talk: this.pTalk.slice(),
      osc: [this.pOsc[0], this.pOsc[1]],
      rec: this.pRec.slice(),
      tape: { pos: this.tape.pos, ended: this.tapeEnded },
      mon: [this.pMon[this.cur.mon.sel * 3], this.pMon[this.cur.mon.sel * 3 + 1]],
      mons: this.pMon.slice(),
      loud: [this.loud.momentary(), this.loud.shortTerm()],
      rta: this.rtaCh >= 0 ? this.rta.read(this.rtaOut) : [],
    } satisfies Dm7Peaks)
    this.pIn.fill(0)
    this.pNode.fill(0)
    this.pGate.fill(1)
    this.pComp.fill(1)
    this.pJack.fill(0)
    this.pSt = [0, 0]
    this.pCue.fill(0)
    this.pTalk.fill(0)
    this.pOsc.fill(0)
    this.pRec.fill(0)
    this.tapeEnded = false
    this.pMon.fill(0)
    this.since = 0
  }
}

registerProcessor('dm7-mix', Dm7Processor)

/** A row over n jacks, zeros past what was sent. */
function rowOf(r: number[], n: number): Float32Array {
  const x = new Float32Array(n)
  x.set(r.slice(0, n))
  return x
}

// AudioWorklet: the X32's mixing engine (spec 2026-12-11, UM p63 block diagram), in the shared engine's
// AudioContext. Inputs: the engine's feeds (a source track after the preamp gain and the AD, one per
// input). The processing is the CL5's (eqDsp FilterStage, dynDsp Dynamics); the levels come from the
// main thread as linear gains (model/gains.ts), so this file only sums, filters and multiplies.
//
// Nodes: strips 0-47 (CH 1-32, AUX 1-8, FX RTN 1L-4R), mix buses 48-63, main L 64, main R 65, main C 66,
// matrices 67-72. Strip: invert → low cut → gate → 4-band EQ → compressor; output nodes: 6-band EQ →
// compressor. A node with no signal and nothing ringing is skipped.
// Outputs: 0 = what the computer's speakers play (L, R), 1 = the stage subs (L, R; low-passed by the engine).
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { FilterStage } from '@audiovibe/cl5/dsp/eqDsp'
import { Dynamics } from '@audiovibe/cl5/dsp/dynDsp'
import { Reverb } from '@audiovibe/cl5/dsp/reverbDsp'
import { makeFx, type FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { makeInsert, type InsertFx } from './insertFx'
import { FX_RTN0, N_FX, type FxRun } from './protocol'
import { BUS_STRIDE, MAIN_C, MAIN_L, MAIN_R, MATRIX0, N_BUSES, N_JACKS, N_MATRICES, N_NODES, N_STRIPS, STRIP_STRIDE, type NodeProc, type ToX32Worklet, type WorkletGains, type X32Options, type X32Peaks } from './protocol'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: X32Options }) => AudioWorkletProcessor): void
declare const sampleRate: number

const Q = 128
const METER_RATE = 30
/** Recorded samples per message to the main thread (128 quanta, about 0.3 s). */
const RECORD_CHUNK = Q * 128

/** A delay line (made when a delay first turns on). */
class Delay {
  private line: Float32Array | null = null
  private at = 0
  run(b: Float32Array, samples: number) {
    if (samples <= 0) {
      // off: an old tail must not come back when it turns on again
      if (this.line) this.line = null
      return
    }
    if (!this.line || this.line.length < samples + Q) {
      this.line = new Float32Array(samples + Q)
      this.at = 0
    }
    const line = this.line
    const n = line.length
    for (let i = 0; i < Q; i++) {
      line[this.at] = b[i]
      let r = this.at - samples
      if (r < 0) r += n
      b[i] = line[r]
      this.at = this.at + 1 === n ? 0 : this.at + 1
    }
  }
}

class Node {
  buf = new Float32Array(Q)
  /** The signal at IN/LC, before and after the EQ (protocol.ts taps 0-2; 3 is `buf`). */
  taps = [new Float32Array(Q), new Float32Array(Q), new Float32Array(Q)]
  /** Key Solo: the key as the processor hears it. */
  keyBuf = new Float32Array(Q)
  private keyEq = new FilterStage(1)
  gateKey = -1
  dynKey = -1
  keySolo = 0
  lowCut = new FilterStage(1)
  eq = new FilterStage(6)
  gate: Dynamics
  dyn: Dynamics
  invert = false
  /** Its taps hold a signal. */
  tapped = false
  /** Had signal last quantum (its filters may still ring). */
  live = false
  constructor(fs: number) {
    this.gate = new Dynamics(fs)
    this.dyn = new Dynamics(fs)
  }
  dynPre = false
  insPost = false
  mix = 1
  private dry = new Float32Array(Q)
  private line = new Delay()
  delay = 0
  set(p: NodeProc) {
    this.invert = p.invert
    this.lowCut.set(p.pre, 1)
    this.eq.set(p.eq.bands, p.eq.gain)
    this.gate.set(p.gate)
    this.dyn.set(p.dyn)
    this.dynPre = !!p.dynPre
    this.insPost = !!p.insPost
    this.mix = p.mix ?? 1
    this.delay = Math.max(0, Math.round(p.delay ?? 0))
    this.gateKey = p.gateKey ?? -1
    this.dynKey = p.dynKey ?? -1
    this.keySolo = p.keySolo ?? 0
    this.keyEq.set(p.keyFilter ? [p.keyFilter] : [], 1)
  }
  /** Nothing plays here: its taps are silent too. */
  rest() {
    for (const t of this.taps) t.fill(0)
    this.keyBuf.fill(0)
  }
  tap(k: number): Float32Array {
    return k < 3 ? this.taps[k] : this.buf
  }
  private runDyn(b: Float32Array, nodes: Node[]) {
    if (!this.dyn.active) return
    const key = this.dynKey >= 0 ? nodes[this.dynKey].taps[0] : b
    if (this.mix >= 1) {
      this.dyn.process(b, key, b, Q)
      return
    }
    this.dry.set(b)
    this.dyn.process(b, key, b, Q)
    const m = this.mix
    for (let i = 0; i < Q; i++) b[i] = this.dry[i] * (1 - m) + b[i] * m
  }
  /** `nodes`: every node, for a key from another channel (a later one's is a quantum old). */
  run(nodes: Node[], insert?: Fx | null, side = 0) {
    const b = this.buf
    if (this.invert) for (let i = 0; i < Q; i++) b[i] = -b[i]
    if (!this.lowCut.passThrough) this.lowCut.process(b, b, Q)
    this.taps[0].set(b)
    if (this.keySolo === 1) this.solo(this.gateKey >= 0 ? nodes[this.gateKey].taps[0] : b)
    if (this.gate.active) this.gate.process(b, this.gateKey >= 0 ? nodes[this.gateKey].taps[0] : b, b, Q)
    if (insert && !this.insPost) insert.insert(b, side)
    if (this.dynPre) {
      if (this.keySolo === 2) this.solo(this.dynKey >= 0 ? nodes[this.dynKey].taps[0] : b)
      this.runDyn(b, nodes)
    }
    this.taps[1].set(b)
    if (!this.eq.passThrough) this.eq.process(b, b, Q)
    this.taps[2].set(b)
    if (!this.dynPre) {
      if (this.keySolo === 2) this.solo(this.dynKey >= 0 ? nodes[this.dynKey].taps[0] : b)
      this.runDyn(b, nodes)
    }
    if (insert && this.insPost) insert.insert(b, side)
    this.line.run(b, this.delay)
  }
  private solo(key: Float32Array) {
    this.keyBuf.set(key)
    if (!this.keyEq.passThrough) this.keyEq.process(this.keyBuf, this.keyBuf, Q)
  }
  ringing(): boolean {
    return this.lowCut.ringing || this.eq.ringing
  }
}

/** One effect slot: a reverb (reverbDsp) or another type (fxTypes), stereo out. */
class Fx {
  rev: Reverb | null = null
  fx: FxBase | null = null
  ins: InsertFx | null = null
  type = ''
  private mix = 1
  outL = new Float32Array(Q)
  outR = new Float32Array(Q)
  private mono = new Float32Array(Q)
  set(r: FxRun) {
    this.mix = r.mix ?? 1
    if (r.kind === 'ins') {
      const type = r.settings.type === 'premium' ? r.settings.name : r.settings.type
      this.rev = this.fx = null
      if (!this.ins || this.type !== type) this.ins = makeInsert(r.settings, sampleRate)
      this.ins.configure(r.settings)
      this.type = type
      return
    }
    this.ins = null
    if (r.kind === 'rev') {
      this.fx = null
      if (!this.rev) this.rev = new Reverb(sampleRate)
      this.rev.configure(r.settings)
      this.type = 'rev'
    } else {
      this.rev = null
      if (!this.fx || this.type !== r.settings.type) this.fx = makeFx(r.settings.type, sampleRate)
      this.fx?.configure(r.settings)
      this.type = r.settings.type
    }
  }
  /** Runs on its left and right input; silent: nothing came in. A reverb hears both summed. */
  run(input: Float32Array, right: Float32Array, silent: boolean) {
    if (this.rev) {
      if (right !== input) for (let i = 0; i < Q; i++) this.mono[i] = (input[i] + right[i]) * 0.5
      this.rev.process(right === input ? input : this.mono, this.outL, this.outR, silent)
    } else if (this.fx) this.fx.process(input, right, this.outL, this.outR, Q, silent)
    else if (this.ins) this.ins.process(input, right, this.outL, this.outR, Q)
    else {
      this.outL.fill(0)
      this.outR.fill(0)
    }
    const m = this.mix
    if (m < 1) for (let i = 0; i < Q; i++) {
      this.outL[i] = input[i] * (1 - m) + this.outL[i] * m
      this.outR[i] = right[i] * (1 - m) + this.outR[i] * m
    }
  }
  /** As an insert: the signal replaced by the effect. `side` 0: a mono channel hears both sides summed;
   * 1 / 2: the slot's left / right side, of the first / second channel it is inserted into. */
  insert(b: Float32Array, side: number) {
    this.mono.set(b)
    this.run(this.mono, this.mono, false)
    if (side) b.set(side === 1 ? this.outL : this.outR)
    else for (let i = 0; i < Q; i++) b[i] = (this.outL[i] + this.outR[i]) * 0.5
  }
}

function peak(x: Float32Array): number {
  let p = 0
  for (let i = 0; i < Q; i++) {
    const a = x[i] < 0 ? -x[i] : x[i]
    if (a > p) p = a
  }
  return p
}

/** dst += src × g (a gain that glides from g0 to g1 over the quantum). */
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
  sendTaps: Array<number>(N_STRIPS * N_BUSES).fill(3),
  direct: Array<number>(N_STRIPS).fill(0),
  nodeOn: Array<number>(N_NODES).fill(1),
  buses: Array<number>(N_BUSES * BUS_STRIDE).fill(0),
  main: Array<number>(9).fill(0),
  mainC: [0, 0],
  matrices: Array<number>(N_MATRICES).fill(0),
  matSolo: Array<number>(N_MATRICES).fill(0),
  jacks: Array<number>(N_JACKS).fill(-3),
  jackTaps: Array<number>(N_JACKS).fill(4),
  jackMute: Array<boolean>(N_JACKS).fill(false),
  jackDelay: Array<number>(N_JACKS).fill(0),
  fxSrcR: [12, 13, 14, 15],
  fxInR: [0, 0, 0, 0],
  fxSrc: [12, 13, 14, 15],
  fxIn: [0, 0, 0, 0],
  inserts: Array<number>(N_STRIPS + N_BUSES).fill(-1),
  soloActive: false,
  usb: Array<number>(N_STRIPS).fill(-1),
  osc: { gain: 0, nodes: [], type: 0, freq: 1000 },
  rec: { src: [-3, -3], tap: [4, 4], mute: [false, false], trim: 1 },
  monitor: 0,
  phones: 0,
  monitorMono: false,
  monSource: 4,
  monTrim: 1,
  monDelay: 0,
  rta: { nodes: [-1], tap: 3 },
})

class X32Processor extends AudioWorkletProcessor {
  private nodes: Node[]
  private map: number[][] = []
  private through: number[][] = []
  private cur: WorkletGains = EMPTY_GAINS()
  private next: WorkletGains = EMPTY_GAINS()
  private hear: 'phones' | 'stage' = 'phones'
  private rows: [Float32Array, Float32Array, Float32Array, Float32Array] = [new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS)]
  private soloL = new Float32Array(Q)
  private soloR = new Float32Array(Q)
  private monoBus = new Float32Array(Q)
  private outL = new Float32Array(Q)
  private outR = new Float32Array(Q)
  private monL = new Float32Array(Q)
  private pickL = new Float32Array(Q)
  private pickR = new Float32Array(Q)
  private monR = new Float32Array(Q)
  private jackBufs = Array.from({ length: N_JACKS }, () => new Float32Array(Q))
  private fx = Array.from({ length: N_FX }, () => new Fx())
  /** The right side of an insert in two channels (FX 5L in one, FX 5R in the other). */
  private fxR: (Fx | null)[] = Array<Fx | null>(N_FX).fill(null)
  private fxRuns: (FxRun | null)[] = Array<FxRun | null>(N_FX).fill(null)
  private fxBuf = new Float32Array(Q)
  private fxBufR = new Float32Array(Q)
  private jackLines = Array.from({ length: N_JACKS }, () => new Delay())
  private monLines = [new Delay(), new Delay()]
  /** FX 1-4 out of the last quantum: what FX RTN 1L-4R play (one quantum later). */
  private fxRet = Array.from({ length: 8 }, () => new Float32Array(Q))
  private fxLive = [false, false, false, false]
  private insUsers = new Uint8Array(N_FX)
  private insClaimed = new Uint8Array(N_FX)
  // meters
  private pIn = new Float32Array(N_STRIPS)
  private pNode = new Float32Array(N_NODES)
  private pGate = new Float32Array(N_NODES).fill(1)
  private pComp = new Float32Array(N_NODES).fill(1)
  private pJack = new Float32Array(N_JACKS)
  private pMain = [0, 0]
  private since = 0
  // oscillator
  private oscBuf = new Float32Array(Q)
  private oscPhase = 0
  private pink = [0, 0, 0, 0, 0, 0, 0]
  private seed = 22222
  // USB recorder / player
  private recOn = false
  private recL = new Float32Array(RECORD_CHUNK)
  private recR = new Float32Array(RECORD_CHUNK)
  private recN = 0
  private playL: Float32Array | null = null
  private playR: Float32Array | null = null
  private playPos = 0
  private playing = false
  private pRec = [0, 0]
  private pPlay = [0, 0]
  private usbBuf = [new Float32Array(Q), new Float32Array(Q)]

  constructor(options: { processorOptions: X32Options }) {
    super()
    void options
    this.nodes = Array.from({ length: N_NODES }, () => new Node(sampleRate))
    this.port.onmessage = (e: MessageEvent<ToX32Worklet>) => this.receive(e.data)
  }

  private receive(m: ToX32Worklet) {
    switch (m.t) {
      case 'inputs':
        this.map = m.map.map((l) => l.slice())
        this.through = m.jacks.map((l) => l.slice())
        break
      case 'proc':
        m.nodes.forEach((p, k) => p && this.nodes[k]?.set(p))
        break
      case 'gains':
        this.next = m.gains
        break
      case 'fx':
        m.slots.forEach((r, k) => {
          if (!r) return
          this.fx[k]?.set(r)
          this.fxR[k]?.set(r)
          this.fxRuns[k] = r
        })
        break
      case 'listen':
        this.hear = m.hear
        m.rows.forEach((r, k) => this.rows[k].set(r.slice(0, N_JACKS)))
        break
      case 'usbRec':
        if (!m.on && this.recOn) this.flushRec()
        this.recOn = m.on
        this.recN = 0
        break
      case 'usbPlay':
        if (m.l) {
          this.playL = m.l
          this.playR = m.r ?? m.l
        }
        if (m.pos !== undefined) this.playPos = Math.max(0, Math.floor(m.pos))
        this.playing = m.playing && !!this.playL
        break
    }
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const a = this.cur
    const b = this.next
    const nodes = this.nodes
    // clear the summing nodes
    for (let k = N_STRIPS; k < N_NODES; k++) nodes[k].buf.fill(0)
    this.soloL.fill(0)
    this.soloR.fill(0)
    this.monoBus.fill(0)
    // ---- strips ----
    const users = this.insUsers
    const claimed = this.insClaimed
    users.fill(0)
    claimed.fill(0)
    for (const slot of b.inserts) if (slot >= 0 && slot < N_FX) users[slot]++
    /** The side of the insert just handed out (Fx.insert). */
    let side = 0
    const insertOf = (k: number): Fx | null => {
      const slot = b.inserts[k] ?? -1
      if (slot < 0 || slot >= N_FX || claimed[slot] >= 2) return null
      side = users[slot] > 1 ? ++claimed[slot] : 0
      if (!side) claimed[slot] = 2
      if (side < 2) return this.fx[slot]
      if (!this.fxR[slot]) {
        this.fxR[slot] = new Fx()
        if (this.fxRuns[slot]) this.fxR[slot]!.set(this.fxRuns[slot]!)
      }
      return this.fxR[slot]
    }
    this.runPlayer()
    for (let s = 0; s < N_STRIPS; s++) {
      const n = nodes[s]
      const src = this.map[s]
      let has = false
      n.buf.fill(0)
      if (s >= FX_RTN0 && s < FX_RTN0 + 8) {
        if (this.fxLive[(s - FX_RTN0) >> 1]) {
          n.buf.set(this.fxRet[s - FX_RTN0])
          has = true
        }
      } else if ((b.usb[s] ?? -1) >= 0) {
        if (this.playing) {
          n.buf.set(this.usbBuf[b.usb[s]])
          has = true
        }
      } else if (src) for (const i of src) {
        const x = inputs[i]?.[0]
        if (!x) continue
        has = true
        for (let j = 0; j < Q; j++) n.buf[j] += x[j]
      }
      const ins = insertOf(s)
      const keyed = n.keySolo > 0
      if (!has && !n.live && !ins && !keyed) {
        if (n.tapped) n.rest()
        n.tapped = false
        continue
      }
      n.tapped = true
      const pin = peak(n.buf)
      if (pin > this.pIn[s]) this.pIn[s] = pin
      n.run(nodes, ins, side)
      if (keyed) this.soloKey(n)
      n.live = has || n.ringing()
      this.meterNode(s)
      const o = s * STRIP_STRIDE
      addTo(nodes[MAIN_L].buf, n.buf, a.strips[o], b.strips[o])
      addTo(nodes[MAIN_R].buf, n.buf, a.strips[o + 1], b.strips[o + 1])
      addTo(this.monoBus, n.buf, a.strips[o + 2], b.strips[o + 2])
      addTo(this.soloL, n.buf, a.strips[o + 3], b.strips[o + 3])
      addTo(this.soloR, n.buf, a.strips[o + 3], b.strips[o + 3])
      for (let k = 0; k < N_BUSES; k++) addTo(nodes[N_STRIPS + k].buf, n.tap(b.sendTaps[s * N_BUSES + k]), a.strips[o + 4 + k], b.strips[o + 4 + k])
    }
    // ---- oscillator into its bus / main / matrix ----
    if (b.osc.gain > 0 && b.osc.nodes.length) {
      this.runOsc(b.osc.type, b.osc.freq, b.osc.gain)
      for (const k of b.osc.nodes) if (nodes[k]) addTo(nodes[k].buf, this.oscBuf, 1, 1)
    }
    // ---- mix buses ----
    for (let k = 0; k < N_BUSES; k++) {
      const n = nodes[N_STRIPS + k]
      const ins = insertOf(N_STRIPS + k)
      n.run(nodes, ins, side)
      if (n.keySolo) this.soloKey(n)
      this.meterNode(N_STRIPS + k)
      const o = k * BUS_STRIDE
      addTo(nodes[MAIN_L].buf, n.buf, a.buses[o], b.buses[o])
      addTo(nodes[MAIN_R].buf, n.buf, a.buses[o + 1], b.buses[o + 1])
      addTo(this.monoBus, n.buf, a.buses[o + 2], b.buses[o + 2])
      addTo(this.soloL, n.buf, a.buses[o + 4], b.buses[o + 4])
      addTo(this.soloR, n.buf, a.buses[o + 4], b.buses[o + 4])
      for (let m = 0; m < N_MATRICES; m++) addTo(nodes[MATRIX0 + m].buf, n.buf, a.buses[o + 5 + m], b.buses[o + 5 + m])
    }
    // ---- FX 1-4: fed by their bus (after its fader), heard on FX RTN next quantum ----
    for (let f = 0; f < 4; f++) {
      const fx = this.fx[f]
      const from = b.fxSrc[f] ?? 12
      if (from < 0) {
        // an insert: its return plays nothing
        this.fxLive[f] = false
        continue
      }
      const fromR = b.fxSrcR[f] ?? from
      this.fxBuf.fill(0)
      addTo(this.fxBuf, nodes[N_STRIPS + from].buf, a.fxIn[f] ?? 0, b.fxIn[f] ?? 0)
      let right = this.fxBuf
      if (fromR !== from && fromR >= 0) {
        right = this.fxBufR
        right.fill(0)
        addTo(right, nodes[N_STRIPS + fromR].buf, a.fxInR[f] ?? 0, b.fxInR[f] ?? 0)
      }
      const silent = peak(this.fxBuf) < 1e-7 && (right === this.fxBuf || peak(right) < 1e-7)
      fx.run(this.fxBuf, right, silent)
      this.fxRet[2 * f].set(fx.outL)
      this.fxRet[2 * f + 1].set(fx.outR)
      this.fxLive[f] = !silent || peak(fx.outL) > 1e-7 || peak(fx.outR) > 1e-7
    }
    // ---- main LR ----
    const L = nodes[MAIN_L]
    const R = nodes[MAIN_R]
    L.run(nodes)
    R.run(nodes)
    if (L.keySolo) this.soloKey(L)
    this.meterNode(MAIN_L)
    this.meterNode(MAIN_R)
    this.outL.fill(0)
    this.outR.fill(0)
    addTo(this.outL, L.buf, a.main[0], b.main[0])
    addTo(this.outR, R.buf, a.main[1], b.main[1])
    addTo(this.soloL, L.buf, a.main[2], b.main[2])
    addTo(this.soloR, R.buf, a.main[2], b.main[2])
    for (let m = 0; m < N_MATRICES; m++) {
      // the matrix send is post fader: its gain carries the main fader
      addTo(nodes[MATRIX0 + m].buf, L.buf, a.main[3 + m] * Math.SQRT1_2, b.main[3 + m] * Math.SQRT1_2)
      addTo(nodes[MATRIX0 + m].buf, R.buf, a.main[3 + m] * Math.SQRT1_2, b.main[3 + m] * Math.SQRT1_2)
    }
    // ---- main C (mono bus) ----
    const C = nodes[MAIN_C]
    C.buf.set(this.monoBus)
    C.run(nodes)
    if (C.keySolo) this.soloKey(C)
    this.meterNode(MAIN_C)
    addTo(this.soloL, C.buf, a.mainC[1] * Math.SQRT1_2, b.mainC[1] * Math.SQRT1_2)
    addTo(this.soloR, C.buf, a.mainC[1] * Math.SQRT1_2, b.mainC[1] * Math.SQRT1_2)
    // ---- matrices ----
    for (let m = 0; m < N_MATRICES; m++) {
      nodes[MATRIX0 + m].run(nodes)
      if (nodes[MATRIX0 + m].keySolo) this.soloKey(nodes[MATRIX0 + m])
      this.meterNode(MATRIX0 + m)
      // a soloed matrix (mono) on both sides of the solo bus
      if (b.matSolo[m] || a.matSolo[m]) {
        addTo(this.soloL, nodes[MATRIX0 + m].buf, a.matSolo[m], b.matSolo[m])
        addTo(this.soloR, nodes[MATRIX0 + m].buf, a.matSolo[m], b.matSolo[m])
      }
    }
    // ---- monitor: the solo bus while anything is soloed, else the source MONITOR picks ----
    let srcL = this.soloL
    let srcR = this.soloR
    if (!b.soloActive) {
      const pair = [null, [this.outL, this.outR], [this.outL, this.outR], [L.buf, R.buf], [this.outL, this.outR], [nodes[36].buf, nodes[37].buf], [nodes[38].buf, nodes[39].buf]][b.monSource]
      srcL = this.pickL
      srcR = this.pickR
      srcL.fill(0)
      srcR.fill(0)
      if (pair) {
        addTo(srcL, pair[0], a.monTrim, b.monTrim)
        addTo(srcR, pair[1], a.monTrim, b.monTrim)
      }
      if (b.monSource === 2) {
        addTo(srcL, C.buf, a.mainC[0] * a.monTrim * Math.SQRT1_2, b.mainC[0] * b.monTrim * Math.SQRT1_2)
        addTo(srcR, C.buf, a.mainC[0] * a.monTrim * Math.SQRT1_2, b.mainC[0] * b.monTrim * Math.SQRT1_2)
      }
    }
    this.monL.fill(0)
    this.monR.fill(0)
    if (b.monitorMono) {
      addTo(this.monL, srcL, 0.5, 0.5)
      addTo(this.monL, srcR, 0.5, 0.5)
      this.monR.set(this.monL)
    } else {
      this.monL.set(srcL)
      this.monR.set(srcR)
    }
    this.monLines[0].run(this.monL, b.monDelay)
    this.monLines[1].run(this.monR, b.monDelay)
    this.runRta(b, outputs[2]?.[0])
    // ---- output jacks ----
    for (let j = 0; j < N_JACKS; j++) {
      const buf = this.jackBufs[j]
      buf.fill(0)
      const s0 = a.jacks[j]
      const s1 = b.jacks[j]
      if (s1 === -1) addTo(buf, this.monL, a.monitor, b.monitor)
      else if (s1 === -2) addTo(buf, this.monR, a.monitor, b.monitor)
      else if (s1 >= 0) {
        // a new source jumps; the same source glides
        const tap = b.jackTaps[j]
        const [g1, src] = this.tapOf(b, s1, tap, b.jackMute[j])
        const g0 = s0 === s1 && a.jackTaps[j] === tap ? this.tapOf(a, s0, tap, b.jackMute[j])[0] : g1
        if (src) addTo(buf, src, g0, g1)
      }
      for (const i of this.through[j] ?? []) if (inputs[i]?.[0]) addTo(buf, inputs[i][0], 1, 1)
      this.jackLines[j].run(buf, b.jackDelay[j])
      const p = peak(buf)
      if (p > this.pJack[j]) this.pJack[j] = p
    }
    if (this.recOn || b.rec.src[0] !== -3) this.record(b)
    const pl = peak(this.outL)
    const pr = peak(this.outR)
    if (pl > this.pMain[0]) this.pMain[0] = pl
    if (pr > this.pMain[1]) this.pMain[1] = pr
    // ---- what the computer plays ----
    const o0 = outputs[0]
    const o1 = outputs[1]
    if (this.hear === 'phones') {
      o0[0]?.set(this.monL)
      o0[1]?.set(this.monR)
      if (o0[0]) for (let i = 0; i < Q; i++) o0[0][i] *= b.phones
      if (o0[1]) for (let i = 0; i < Q; i++) o0[1][i] *= b.phones
    } else {
      const targets = [o0[0], o0[1], o1?.[0], o1?.[1]]
      targets.forEach((t, r) => {
        if (!t) return
        const row = this.rows[r]
        for (let j = 0; j < N_JACKS; j++) if (row[j] !== 0) addTo(t, this.jackBufs[j], row[j], row[j])
      })
    }
    this.cur = b
    this.since += Q
    if (this.since >= sampleRate / METER_RATE) this.report()
    return true
  }

  /** The oscillator's next quantum (sine, pink or white noise) at gain g. */
  private runOsc(type: number, freq: number, g: number) {
    const o = this.oscBuf
    if (type === 0) {
      const inc = (2 * Math.PI * freq) / sampleRate
      for (let i = 0; i < Q; i++) {
        o[i] = Math.sin(this.oscPhase) * g
        this.oscPhase += inc
      }
      if (this.oscPhase > 2 * Math.PI * 1000) this.oscPhase %= 2 * Math.PI
      return
    }
    const p = this.pink
    for (let i = 0; i < Q; i++) {
      // xorshift white noise, −1…1
      this.seed ^= this.seed << 13
      this.seed ^= this.seed >>> 17
      this.seed ^= this.seed << 5
      const w = ((this.seed >>> 0) / 4294967296) * 2 - 1
      if (type === 2) {
        o[i] = w * g * 0.5
        continue
      }
      // Paul Kellet's pink filter
      p[0] = 0.99886 * p[0] + w * 0.0555179
      p[1] = 0.99332 * p[1] + w * 0.0750759
      p[2] = 0.969 * p[2] + w * 0.153852
      p[3] = 0.8665 * p[3] + w * 0.3104856
      p[4] = 0.55 * p[4] + w * 0.5329522
      p[5] = -0.7616 * p[5] - w * 0.016898
      o[i] = (p[0] + p[1] + p[2] + p[3] + p[4] + p[5] + p[6] + w * 0.5362) * 0.11 * g
      p[6] = w * 0.115926
    }
  }

  /** The USB player's next quantum into usbBuf (L, R); reports its position. */
  private runPlayer() {
    const [l, r] = this.usbBuf
    l.fill(0)
    r.fill(0)
    if (!this.playing || !this.playL || !this.playR) return
    const n = Math.min(Q, this.playL.length - this.playPos)
    if (n > 0) {
      l.set(this.playL.subarray(this.playPos, this.playPos + n))
      r.set(this.playR.subarray(this.playPos, this.playPos + n))
      this.playPos += n
    }
    const pl = peak(l)
    const pr = peak(r)
    if (pl > this.pPlay[0]) this.pPlay[0] = pl
    if (pr > this.pPlay[1]) this.pPlay[1] = pr
    if (this.playPos >= this.playL.length) {
      this.playing = false
      this.port.postMessage({ t: 'usbPos', pos: this.playPos, ended: true })
    }
  }

  /** The recorder's taps (meter always, the file while recording). */
  private record(b: WorkletGains) {
    const take = (c: 0 | 1): [number, Float32Array | null] => {
      const node = b.rec.src[c]
      if (node === -1) return [b.monitor, this.monL]
      if (node === -2) return [b.monitor, this.monR]
      return this.tapOf(b, node, b.rec.tap[c], b.rec.mute[c])
    }
    const sides = [take(0), take(1)]
    const srcs = [sides[0][1], sides[1][1]]
    const gs = [sides[0][0] * b.rec.trim, sides[1][0] * b.rec.trim]
    const dst = [this.recL, this.recR]
    for (let c = 0; c < 2; c++) {
      const x = srcs[c]
      let p = 0
      for (let i = 0; i < Q; i++) {
        const v = x ? x[i] * gs[c] : 0
        if (this.recOn) dst[c][this.recN + i] = v
        const a = v < 0 ? -v : v
        if (a > p) p = a
      }
      if (p > this.pRec[c]) this.pRec[c] = p
    }
    if (!this.recOn) return
    this.recN += Q
    if (this.recN >= RECORD_CHUNK) this.flushRec()
  }

  private flushRec() {
    if (this.recN <= 0) return
    const l = this.recL.slice(0, this.recN)
    const r = this.recR.slice(0, this.recN)
    this.port.postMessage({ t: 'usbChunk', l, r }, [l.buffer, r.buffer])
    this.recN = 0
  }

  /** The gain and signal of a jack's source: a channel, bus, main or matrix, after its fader (tap 4) or
   * at a tap before it (silent while muted with `mute`). */
  private tapOf(g: WorkletGains, node: number, tap = 4, mute = false): [number, Float32Array | null] {
    if (node < 0) return [0, null]
    if (tap < 4 && node < N_NODES) return [mute ? g.nodeOn[node] : 1, this.nodes[node].tap(tap)]
    if (node < N_STRIPS) return [g.direct[node], this.nodes[node].buf]
    if (node >= N_STRIPS && node < MAIN_L) return [g.buses[(node - N_STRIPS) * BUS_STRIDE + 3], this.nodes[node].buf]
    if (node === MAIN_L) return [1, this.outL]
    if (node === MAIN_R) return [1, this.outR]
    if (node === MAIN_C) return [g.mainC[0], this.nodes[MAIN_C].buf]
    if (node >= MATRIX0 && node < N_NODES) return [g.matrices[node - MATRIX0], this.nodes[node].buf]
    return [0, null]
  }

  /** Key Solo: a processor's key on both sides of the solo bus. */
  private soloKey(n: Node) {
    addTo(this.soloL, n.keyBuf, Math.SQRT1_2, Math.SQRT1_2)
    addTo(this.soloR, n.keyBuf, Math.SQRT1_2, Math.SQRT1_2)
  }

  /** The RTA's signal (mono) on output 2. */
  private runRta(b: WorkletGains, out: Float32Array | undefined) {
    if (!out) return
    const { nodes, tap } = b.rta
    if (nodes[0] < 0) {
      const solo = nodes[0] === -2 && b.soloActive
      addTo(out, solo ? this.soloL : this.monL, 0.5, 0.5)
      addTo(out, solo ? this.soloR : this.monR, 0.5, 0.5)
      return
    }
    for (const k of nodes) if (this.nodes[k]) addTo(out, this.nodes[k].tap(tap), 1 / nodes.length, 1 / nodes.length)
  }

  private meterNode(k: number) {
    const n = this.nodes[k]
    const p = peak(n.buf)
    if (p > this.pNode[k]) this.pNode[k] = p
    if (n.gate.active) this.pGate[k] = Math.min(this.pGate[k], n.gate.takeGr())
    if (n.dyn.active) this.pComp[k] = Math.min(this.pComp[k], n.dyn.takeGr())
  }

  private report() {
    this.port.postMessage({
      t: 'meters',
      stripIn: Array.from(this.pIn),
      nodes: Array.from(this.pNode),
      gate: Array.from(this.pGate),
      comp: Array.from(this.pComp),
      jacks: Array.from(this.pJack),
      mainOut: [this.pMain[0], this.pMain[1]],
      rec: [this.pRec[0], this.pRec[1]],
      play: [this.pPlay[0], this.pPlay[1]],
    } satisfies X32Peaks)
    if (this.playing) this.port.postMessage({ t: 'usbPos', pos: this.playPos, ended: false })
    this.pRec = [0, 0]
    this.pPlay = [0, 0]
    this.pIn.fill(0)
    this.pNode.fill(0)
    this.pGate.fill(1)
    this.pComp.fill(1)
    this.pJack.fill(0)
    this.pMain = [0, 0]
    this.since = 0
  }
}

registerProcessor('x32-mix', X32Processor)

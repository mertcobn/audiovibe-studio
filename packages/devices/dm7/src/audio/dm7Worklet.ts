// AudioWorklet: the DM7's mixing engine (spec 2026-12-19-dm7-design.md §Ses), in the shared engine's
// AudioContext; a smaller copy of the X32's (x32Worklet.ts). Inputs: the engine's feeds (a source track
// after the head amp). The processing is the CL5's (eqDsp FilterStage, dynDsp Dynamics); the levels come
// from the main thread as linear gains (model/gains.ts), so this file only sums, filters and multiplies.
//
// Nodes: channels 0-119, MIX 120-167, STEREO L 168 / R 169, MATRIX 170-181. Channel: invert → HPF →
// Dynamics 1 → 4-band EQ → Dynamics 2. A channel with no signal and nothing ringing costs nothing.
// Outputs: 0 = what the computer's speakers play (L, R), 1 = the stage subs (L, R).
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { FilterStage } from '@audiovibe/cl5/dsp/eqDsp'
import { Dynamics } from '@audiovibe/cl5/dsp/dynDsp'
import { Reverb } from '@audiovibe/cl5/dsp/reverbDsp'
import { makeFx, type FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { makePremium, type PremiumSettingsParams } from '@audiovibe/cl5/dsp/premiumDsp'
import { Danse } from './danse'
import { RtaBank } from './rta'
import { Loudness } from './loudness'
import { MONA_ML, MONA_MR, MONB_ML, MONB_MR, CUE_BL, CUE_BR, CUE_L, CUE_R, MATRIX0, MIX0, MIX_STRIDE, MONA_L, MONA_R, MONB_L, MONB_R, N_JACKS, N_MATRICES, N_MIXES, N_NODES, N_STRIPS, ST_L, ST_R, STB_L, STB_R, STRIP_STRIDE, type Dm7Peaks, type FxRun, type StripProc, type ToDm7Worklet, type WorkletGains } from './protocol'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new (options: { processorOptions: { inputs: number } }) => AudioWorkletProcessor): void
declare const sampleRate: number

const Q = 128

interface Insert {
  configure(p: PremiumSettingsParams): void
  process(x: Float32Array, out: Float32Array, frames: number): void
}
const METER_RATE = 30

class Strip {
  buf = new Float32Array(Q)
  hpf = new FilterStage(1)
  eq = new FilterStage(4)
  gate: Dynamics
  dyn: Dynamics
  invert = false
  live = false
  /** A Premium rack (or DaNSe) inserted after the dynamics. */
  prem: Insert | null = null
  premType = ''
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
  }
  run() {
    const b = this.buf
    if (this.invert) for (let i = 0; i < Q; i++) b[i] = -b[i]
    if (!this.hpf.passThrough) this.hpf.process(b, b, Q)
    if (this.gate.active) this.gate.process(b, b, b, Q)
    if (!this.eq.passThrough) this.eq.process(b, b, Q)
    if (this.dyn.active) this.dyn.process(b, b, b, Q)
    if (this.prem) {
      this.prem.process(b, this.tmp, Q)
      b.set(this.tmp)
    }
  }
  ringing(): boolean {
    return this.hpf.ringing || this.eq.ringing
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
  mon: { srcsA: [ST_L, ST_R], srcsB: [], sel: 0, outA: 1, outB: 1, cue: -1, cueGain: 1, cuePost: false, cueA: 1, cueB: 0, mono: false, dim: 1, cueStrips: [], cueNode: -1 },
  osc: { gain: 0, type: 0, freq: 1000, mixes: Array<number>(N_MIXES).fill(0), st: 0 },
  tb: { gain: 0, src: 0, mixes: Array<number>(N_MIXES).fill(0), st: 0, jacks: Array<number>(N_JACKS).fill(0) },
  rta: -1,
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

/** An FX rack: a reverb (reverbDsp) or another type (fxTypes), mono in, stereo out. */
class Fx {
  rev: Reverb | null = null
  fx: FxBase | null = null
  type = ''
  src = -1
  ret = 0
  outL = new Float32Array(Q)
  outR = new Float32Array(Q)
  set(r: FxRun) {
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
  run(input: Float32Array, silent: boolean) {
    if (this.rev) this.rev.process(input, this.outL, this.outR, silent)
    else if (this.fx) this.fx.process(input, input, this.outL, this.outR, Q, silent)
    else {
      this.outL.fill(0)
      this.outR.fill(0)
    }
  }
}

/** OSCILLATOR: a sine or pink noise (Paul Kellet's filter) into one quantum. */
class Osc {
  buf = new Float32Array(Q)
  private ph = 0
  private b = [0, 0, 0, 0, 0, 0, 0]
  run(type: number, freq: number) {
    const o = this.buf
    if (type === 0) {
      const d = (2 * Math.PI * freq) / sampleRate
      for (let i = 0; i < Q; i++) {
        o[i] = Math.sin(this.ph)
        this.ph += d
      }
      this.ph %= 2 * Math.PI
      return
    }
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
  }
}

class Dm7Processor extends AudioWorkletProcessor {
  private strips: Strip[]
  /** MIX, STEREO and MATRIX sums. */
  private bufs = Array.from({ length: N_NODES - N_STRIPS }, () => new Float32Array(Q))
  private map: number[][] = []
  private cur: WorkletGains = EMPTY_GAINS()
  private next: WorkletGains = EMPTY_GAINS()
  private hear: 'phones' | 'stage' = 'phones'
  private rows = [new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS), new Float32Array(N_JACKS)]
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
  private tbBuf = new Float32Array(Q)
  /** GEQ per node (STEREO: ST_L, run on both sides). */
  private geq = new Map<number, FilterStage[]>()
  private phL = new Float32Array(Q)
  private phR = new Float32Array(Q)
  private monL = new Float32Array(Q)
  private monR = new Float32Array(Q)
  private monBL = new Float32Array(Q)
  private monBR = new Float32Array(Q)
  private cueL = new Float32Array(Q)
  private cueR = new Float32Array(Q)
  private pCue = [0, 0]
  private pMon = [0, 0]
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
        break
      case 'proc':
        m.strips.forEach((p, k) => p && this.strips[k]?.set(p))
        break
      case 'gains':
        this.next = m.gains
        break
      case 'rack':
        this.fx = m.fx.map((f, k) => {
          if (!f) return null
          const x = this.fx[k] ?? new Fx()
          x.set(f.run)
          x.src = f.src
          x.ret = f.ret
          return x
        })
        this.returns = m.returns.slice()
        this.strips.forEach((st, k) => {
          const p = m.premium.find((x) => x && x.ch === k)
          if (!p) {
            st.prem = null
            st.premType = ''
            return
          }
          if (!st.prem || st.premType !== p.type) st.prem = p.type === 'DaNSe' ? (new Danse(sampleRate) as unknown as Insert) : makePremium(p.type, sampleRate)
          st.premType = p.type
          st.prem?.configure(p.params)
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
      case 'listen':
        this.hear = m.hear
        m.rows.forEach((r, k) => {
          this.rows[k].fill(0)
          this.rows[k].set(r.slice(0, N_JACKS))
        })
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
    for (let s = 0; s < N_STRIPS; s++) {
      const n = this.strips[s]
      const src = this.map[s]
      let has = false
      n.buf.fill(0)
      if (src) for (const i of src) {
        const x = inputs[i]?.[0]
        if (!x) continue
        has = true
        for (let j = 0; j < Q; j++) n.buf[j] += x[j]
      }
      // an FX return: the rack's output of the last quantum
      const r = this.returns[s] ?? -1
      const fx = r >= 0 ? this.fx[r >> 1] : null
      if (fx) {
        has = true
        const o = r & 1 ? fx.outR : fx.outL
        for (let j = 0; j < Q; j++) n.buf[j] += o[j] * fx.ret
      }
      if (!has && !n.live) continue
      const pin = peak(n.buf)
      if (pin > this.pIn[s]) this.pIn[s] = pin
      n.run()
      if (s === this.rtaCh) this.rta.process(n.buf, Q)
      n.live = has || n.ringing()
      this.meter(s, n.buf)
      if (n.gate.active) this.pGate[s] = Math.min(this.pGate[s], n.gate.takeGr())
      if (n.dyn.active) this.pComp[s] = Math.min(this.pComp[s], n.dyn.takeGr())
      const o = s * STRIP_STRIDE
      addTo(L, n.buf, a.strips[o], b.strips[o])
      addTo(R, n.buf, a.strips[o + 1], b.strips[o + 1])
      for (let k = 0; k < N_MIXES; k++) addTo(this.node(MIX0 + k), n.buf, a.strips[o + 2 + k], b.strips[o + 2 + k])
      if (a.strips[o + 2 + N_MIXES] || b.strips[o + 2 + N_MIXES] || a.strips[o + 3 + N_MIXES] || b.strips[o + 3 + N_MIXES]) {
        addTo(BL, n.buf, a.strips[o + 2 + N_MIXES], b.strips[o + 2 + N_MIXES])
        addTo(BR, n.buf, a.strips[o + 3 + N_MIXES], b.strips[o + 3 + N_MIXES])
      }
    }
    if (b.osc.gain > 0 || a.osc.gain > 0) {
      this.osc.run(b.osc.type, b.osc.freq)
      for (let k = 0; k < N_MIXES; k++) if (b.osc.mixes[k]) addTo(this.node(MIX0 + k), this.osc.buf, a.osc.gain, b.osc.gain)
      if (b.osc.st) {
        addTo(L, this.osc.buf, a.osc.gain, b.osc.gain)
        addTo(R, this.osc.buf, a.osc.gain, b.osc.gain)
      }
    }
    if (b.tb.gain > 0 || a.tb.gain > 0) {
      const t = this.tbBuf
      if (b.tb.src > 0) {
        t.fill(0)
        for (const i of this.map[N_STRIPS] ?? []) {
          const x = inputs[i]?.[0]
          if (x) for (let j = 0; j < Q; j++) t[j] += x[j]
        }
      } else {
        this.tbVoice.run()
        t.set(this.tbVoice.buf)
      }
      for (let k = 0; k < N_MIXES; k++) if (b.tb.mixes[k]) addTo(this.node(MIX0 + k), t, a.tb.gain, b.tb.gain)
      if (b.tb.st) {
        addTo(L, t, a.tb.gain, b.tb.gain)
        addTo(R, t, a.tb.gain, b.tb.gain)
      }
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
      // CUE A (the cued channel, DCA or output) and the selected MONITOR (its DEFINE's sources, post fader);
      // the PHONES hear the cue while something is cued, else the monitor
      const m = b.mon
      const pl = this.cueL
      const pr = this.cueR
      pl.fill(0)
      pr.fill(0)
      // MONITOR A and B, each from its DEFINE; the PHONES hear the selected one
      this.sumMonitor(b, m.srcsA, this.monL, this.monR)
      this.sumMonitor(b, m.srcsB, this.monBL, this.monBR)
      const ml = m.sel ? this.monBL : this.monL
      const mr = m.sel ? this.monBR : this.monR
      let cued = true
      const cue = m.cue >= 0 ? this.strips[m.cue] : null
      if (cue) {
        const o = m.cue * STRIP_STRIDE
        const gl = m.cuePost ? b.strips[o] * Math.SQRT2 : 1
        const gr = m.cuePost ? b.strips[o + 1] * Math.SQRT2 : 1
        if (cue.live) {
          addTo(pl, cue.buf, gl * m.cueGain, gl * m.cueGain)
          addTo(pr, cue.buf, gr * m.cueGain, gr * m.cueGain)
        }
      } else if (m.cueStrips.length) {
        // a cued DCA: its member channels, before their faders (PFL)
        for (const k of m.cueStrips) {
          const st = this.strips[k]
          if (!st?.live) continue
          addTo(pl, st.buf, m.cueGain, m.cueGain)
          addTo(pr, st.buf, m.cueGain, m.cueGain)
        }
      } else if (m.cueNode >= MIX0 && m.cueNode < ST_L) {
        // a cued MIX: the bus before its fader (PFL)
        addTo(pl, this.node(m.cueNode), m.cueGain, m.cueGain)
        addTo(pr, this.node(m.cueNode), m.cueGain, m.cueGain)
      } else if (m.cueNode === ST_L || m.cueNode === STB_L) {
        // cued STEREO A or STEREO B, before its master fader (STEREO B set to MONO is already summed)
        const g = m.cueGain
        addTo(pl, m.cueNode === ST_L ? L : this.node(STB_L), g, g)
        addTo(pr, m.cueNode === ST_L ? R : this.node(STB_R), g, g)
      } else cued = false
      if (cued) {
        const cl = peak(pl)
        const cr = peak(pr)
        if (cl > this.pCue[0]) this.pCue[0] = cl
        if (cr > this.pCue[1]) this.pCue[1] = cr
      }
      this.phL.set(cued ? pl : ml)
      this.phR.set(cued ? pr : mr)
      const nl = peak(ml)
      const nr = peak(mr)
      if (nl > this.pMon[0]) this.pMon[0] = nl
      if (nr > this.pMon[1]) this.pMon[1] = nr
      const hl = this.phL
      const hr = this.phR
      if (m.mono) for (let i = 0; i < Q; i++) hl[i] = hr[i] = (hl[i] + hr[i]) / 2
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
      if (b.tb.jacks[j] && (b.tb.gain > 0 || a.tb.gain > 0)) addTo(buf, this.tbBuf, a.tb.gain, b.tb.gain)
      const p = peak(buf)
      if (p > this.pJack[j]) this.pJack[j] = p
    }
    if (this.hear === 'phones') {
      const m = b.mon
      if (o0[0]) addTo(o0[0], this.phL, a.phones * a.mon.dim, b.phones * m.dim)
      if (o0[1]) addTo(o0[1], this.phR, a.phones * a.mon.dim, b.phones * m.dim)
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

  /** A MONITOR bus: its DEFINE's outputs, post fader; L nodes left, R nodes right, the others both. */
  private sumMonitor(b: WorkletGains, srcs: number[], ml: Float32Array, mr: Float32Array): void {
    ml.fill(0)
    mr.fill(0)
    for (const k of srcs) {
      const [g, src] = this.tapOf(b, k)
      if (!src) continue
      if (k !== ST_R && k !== STB_R) addTo(ml, src, g, g)
      if (k !== ST_L && k !== STB_L) addTo(mr, src, g, g)
    }
  }

  /** The gain and signal of a jack's source: a MIX, STEREO or MATRIX output, MONITOR A/B or CUE A. */
  private tapOf(g: WorkletGains, k: number): [number, Float32Array | null] {
    if (k >= MIX0 && k < ST_L) return [g.mixes[(k - MIX0) * MIX_STRIDE + 2], this.node(k)]
    if (k === ST_L) return [1, this.outL]
    if (k === ST_R) return [1, this.outR]
    if (k === STB_L) return [1, this.outBL]
    if (k === STB_R) return [1, this.outBR]
    if (k >= MATRIX0 && k < MATRIX0 + N_MATRICES) return [g.matrices[k - MATRIX0], this.node(k)]
    if (k === MONA_L) return [g.mon.outA, this.monL]
    if (k === MONA_R) return [g.mon.outA, this.monR]
    if (k === MONB_L) return [g.mon.outB, this.monBL]
    if (k === MONB_R) return [g.mon.outB, this.monBR]
    if (k === CUE_L) return [g.mon.cueA, this.cueL]
    if (k === CUE_R) return [g.mon.cueA, this.cueR]
    if (k === MONA_ML) return [1, this.monL]
    if (k === MONA_MR) return [1, this.monR]
    if (k === MONB_ML) return [1, this.monBL]
    if (k === MONB_MR) return [1, this.monBR]
    if (k === CUE_BL) return [g.mon.cueB, this.cueL]
    if (k === CUE_BR) return [g.mon.cueB, this.cueR]
    return [0, null]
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
      mon: [this.pMon[0], this.pMon[1]],
      loud: [this.loud.momentary(), this.loud.shortTerm()],
      rta: this.rtaCh >= 0 ? this.rta.read(this.rtaOut) : [],
    } satisfies Dm7Peaks)
    this.pIn.fill(0)
    this.pNode.fill(0)
    this.pGate.fill(1)
    this.pComp.fill(1)
    this.pJack.fill(0)
    this.pSt = [0, 0]
    this.pCue = [0, 0]
    this.pMon = [0, 0]
    this.since = 0
  }
}

registerProcessor('dm7-mix', Dm7Processor)

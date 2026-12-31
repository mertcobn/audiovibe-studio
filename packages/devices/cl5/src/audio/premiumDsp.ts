// The PREMIUM RACK processors as the mixer runs them (RM p145-152, Data List p273-274): one per
// rack side (DUAL: unit A on L, unit B on R; STEREO: unit A on both sides). The real VCM models
// are not published: each processor is built from common blocks (fxBlocks.ts) so that every knob
// does what the manual says. The transformer and tube colour is not modelled; "IN" off and
// ALL BYPASS pass the sound unchanged. A STEREO-mounted processor is linked: both sides' detectors
// hear the louder of L and R (setLink), so both sides are turned down alike. TODO(verify) the curves
// against the real processors.
//
// Pure code without side effects: the mixing worklet runs it.

import { Biquad, Compressor, dbGain } from './fxBlocks'

export type PremiumValue = number | string
export type PremiumSettingsParams = Record<string, PremiumValue>

/** One processor of a rack side. */
export abstract class PremiumProc {
  protected readonly fs: number
  protected p: PremiumSettingsParams = {}
  /** STEREO link: the louder side's level |L|,|R| (max) and the (L + R) / 2 signal, or null. */
  protected linkAbs: Float32Array | null = null
  protected linkMid: Float32Array | null = null
  constructor(fs: number) {
    this.fs = fs
  }
  /** Links the detector to both sides of a STEREO mount (null: its own side only). */
  setLink(abs: Float32Array | null, mid: Float32Array | null): void {
    this.linkAbs = abs
    this.linkMid = mid
  }
  /** Detector level of sample i: the linked level, or the sample's own. */
  protected det(v: number, i: number, gain = 1): number {
    const l = this.linkAbs
    if (l) return l[i] * gain
    return v < 0 ? -v : v
  }
  configure(p: PremiumSettingsParams): void {
    this.p = p
    this.setup()
  }
  protected n(k: string, d = 0): number {
    const v = this.p[k]
    return typeof v === 'number' && Number.isFinite(v) ? v : d
  }
  protected on(k: string, d = 'ON'): boolean {
    return (this.p[k] ?? d) === 'ON'
  }
  /** Compressors whose gain reduction the meters show. */
  protected meters(): Compressor[] {
    return []
  }
  /** The most gain reduction since the last call, dB (≤ 0; 0 for the EQs). */
  takeGr(): number {
    let m = 0
    for (const c of this.meters()) {
      if (c.minDb < m) m = c.minDb
      c.minDb = 0
    }
    return m
  }
  /** Dynamic EQ: each band's gain now, dB (the moving curve, RM p150); 0 for the others. */
  bandGains(): [number, number] {
    return [0, 0]
  }
  protected abstract setup(): void
  /** In place is allowed (x === out). */
  abstract process(x: Float32Array, out: Float32Array, frames: number): void
  abstract reset(): void
}

const copy = (x: Float32Array, out: Float32Array, frames: number) => {
  if (out !== x) for (let i = 0; i < frames; i++) out[i] = x[i]
}

function runChain(fs: Biquad[], x: number): number {
  for (const f of fs) if (f.on) x = f.run(x)
  return x
}

/** Portico5033: TRIM, LF shelf, LMF/MF/HMF bells with Q, HF shelf; LF/HF IN switches both shelves (RM p146). */
class Portico5033 extends PremiumProc {
  private f = [0, 1, 2, 3, 4].map(() => new Biquad(this.fs))
  private trim = 1
  private bypass = false
  protected setup(): void {
    this.trim = dbGain(this.n('TRIM'))
    this.bypass = this.on('ALL BYPASS', 'OFF')
    const [lf, lmf, mf, hmf, hf] = this.f
    const shelves = this.on('LF/HF IN')
    if (shelves && this.n('LF GAIN') !== 0) lf.set('lshelf', this.n('LF FREQ', 80), Math.SQRT1_2, this.n('LF GAIN'))
    else lf.on = false
    if (shelves && this.n('HF GAIN') !== 0) hf.set('hshelf', this.n('HF FREQ', 12000), Math.SQRT1_2, this.n('HF GAIN'))
    else hf.on = false
    for (const [b, band] of [[lmf, 'LMF'], [mf, 'MF'], [hmf, 'HMF']] as const) {
      if (this.on(`${band} IN`) && this.n(`${band} GAIN`) !== 0) b.set('peak', this.n(`${band} FREQ`, 1000), this.n(`${band} Q`, 2), this.n(`${band} GAIN`))
      else b.on = false
    }
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const t = this.trim
    for (let i = 0; i < frames; i++) out[i] = this.bypass ? x[i] * t : runChain(this.f, x[i] * t)
  }
  reset(): void {
    for (const f of this.f) f.reset()
  }
}

/** Portico5043: THRESHOLD, RATIO (LIMIT), ATTACK, RELEASE, GAIN; FB: the detector hears the output (RM p147). */
class Portico5043 extends PremiumProc {
  private c = new Compressor(this.fs)
  protected meters(): Compressor[] {
    return [this.c]
  }
  private in = true
  private fb = false
  private gain = 1
  private last = 0
  private lastG = 1
  protected setup(): void {
    this.in = this.on('IN')
    this.fb = this.on('FB')
    const r = this.p['RATIO']
    this.c.thr = this.n('THRESHOLD', -20)
    this.c.ratio = r === 'LIMIT' ? 1000 : this.n('RATIO', 2.5)
    this.c.setTimes(this.n('ATTACK', 40) / 1000, this.n('RELEASE', 250) / 1000)
    this.gain = dbGain(this.n('GAIN'))
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    if (!this.in) return copy(x, out, frames)
    for (let i = 0; i < frames; i++) {
      const v = x[i]
      // FEEDBACK: the detector hears the output (linked: the louder input at the gain now)
      const det = this.fb ? (this.linkAbs ? this.linkAbs[i] * this.lastG : this.last < 0 ? -this.last : this.last) : this.det(v, i)
      const g = this.c.gain(det)
      const y = v * g
      this.last = y
      this.lastG = g
      out[i] = y * this.gain
    }
  }
  reset(): void {
    this.c.reset()
    this.last = 0
    this.lastG = 1
  }
}

/**
 * U76: no threshold; INPUT drives into a fixed threshold, OUTPUT sets the level (RM p148). INPUT
 * -36 dB and OUTPUT -12 dB (the starting values) are unity gain; the threshold sits at -10 dBFS
 * after the input gain. ALL: the ratios of all buttons together, a faster release and an
 * overdriven, distorted sound. TODO(verify) the gain structure
 */
class U76 extends PremiumProc {
  private c = new Compressor(this.fs)
  protected meters(): Compressor[] {
    return [this.c]
  }
  private inG = 1
  private outG = 1
  private all = false
  protected setup(): void {
    this.inG = dbGain(this.n('INPUT', -36) + 36)
    this.outG = dbGain(this.n('OUTPUT', -12) + 12)
    const r = String(this.p['RATIO'] ?? '4')
    this.all = r === 'ALL'
    this.c.thr = -10
    this.c.ratio = this.all ? 40 : Number(r) || 4
    const rel = this.n('RELEASE', 250) / 1000
    this.c.setTimes(this.n('ATTACK', 1) / 1000, this.all ? rel * 0.5 : rel)
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = x[i] * this.inG
      let y = v * this.c.gain(this.det(v, i, this.inG))
      // ALL mode: the overtones of the overdriven circuit
      if (this.all) y = Math.tanh(y * 1.5) / 1.5
      out[i] = y * this.outG
    }
  }
  reset(): void {
    this.c.reset()
  }
}

/**
 * Opt-2A: PEAK REDUCTION sets how much the optical cell turns the sound down (the threshold falls
 * as it rises: 0 dB → -10 dBFS), RATIO, GAIN the output level. The cell reacts in about 10 ms and
 * lets go slowly (about 0.5 s). TODO(verify) the curves
 */
class Opt2A extends PremiumProc {
  private c = new Compressor(this.fs)
  protected meters(): Compressor[] {
    return [this.c]
  }
  private gain = 1
  protected setup(): void {
    this.c.thr = -10 - this.n('PEAK REDUCTION')
    this.c.ratio = this.n('RATIO', 4)
    this.c.knee = 6
    this.c.setTimes(0.01, 0.5)
    this.gain = dbGain(this.n('GAIN'))
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    for (let i = 0; i < frames; i++) {
      const v = x[i]
      out[i] = v * this.c.gain(this.det(v, i)) * this.gain
    }
  }
  reset(): void {
    this.c.reset()
  }
}

const hz = (v: PremiumValue | undefined, d: number): number => {
  const m = /^(\d+(?:\.\d+)?)(k?)$/.exec(String(v ?? ''))
  return m ? Number(m[1]) * (m[2] ? 1000 : 1) : d
}

/**
 * EQ-1A: LOW BOOST and LOW ATTEN at LOW FREQUENCY (the cut a little higher than the boost, as on
 * the passive original), HIGH BOOST a bell at HIGH FREQUENCY whose BAND WIDTH widens it and lowers
 * its peak, HIGH ATTEN a shelf at ATTEN SEL (RM p149). 10 on a knob: LOW BOOST +13.5 dB, LOW ATTEN
 * -17.5 dB, HIGH BOOST +18 dB, HIGH ATTEN -16 dB. TODO(verify) the curves
 */
class Eq1A extends PremiumProc {
  private f = [0, 1, 2, 3].map(() => new Biquad(this.fs))
  private in = true
  protected setup(): void {
    this.in = this.on('IN')
    const [lb, la, hb, ha] = this.f
    const low = hz(this.p['LOW FREQUENCY'], 20)
    const boost = this.n('LOW BOOST')
    const atten = this.n('LOW ATTEN')
    if (boost > 0) lb.set('lshelf', low * 1.5, Math.SQRT1_2, boost * 1.35)
    else lb.on = false
    if (atten > 0) la.set('lshelf', low * 2.5, Math.SQRT1_2, -atten * 1.75)
    else la.on = false
    const hb0 = this.n('HIGH BOOST')
    const bw = this.n('BAND WIDTH', 5)
    if (hb0 > 0) hb.set('peak', hz(this.p['HIGH FREQUENCY'], 10000), 2.5 - 0.21 * bw, hb0 * 1.8 * (1 - 0.03 * bw))
    else hb.on = false
    const ha0 = this.n('HIGH ATTEN')
    if (ha0 > 0) ha.set('hshelf', hz(this.p['ATTEN SEL'], 10000), Math.SQRT1_2, -ha0 * 1.6)
    else ha.on = false
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    if (!this.in) return copy(x, out, frames)
    for (let i = 0; i < frames; i++) out[i] = runChain(this.f, x[i])
  }
  reset(): void {
    for (const f of this.f) f.reset()
  }
}

/** A Dynamic EQ ratio: cut (x:1, ∞:1) or boost (1:x) per dB over (or under) the threshold. */
export function dynEqSlope(ratio: string): number {
  if (ratio === '∞:1') return -1
  let m = /^(\d+(?:\.\d+)?):1$/.exec(ratio)
  if (m) return -(1 - 1 / Number(m[1]))
  m = /^1:(\d+(?:\.\d+)?)$/.exec(ratio)
  return m ? Number(m[1]) - 1 : 0
}

/** Most the Dynamic EQ turns a band up or down, dB. TODO(verify) */
const DYN_EQ_RANGE = 24

class DynBand {
  eq: Biquad
  sc: Biquad
  on = false
  listen = false
  type: 'peak' | 'lshelf' | 'hshelf' = 'peak'
  freq = 1000
  q = 5
  thr = -30
  slope = 0
  above = true
  att = 0
  rel = 0
  env = 0
  gainDb = 0
  applied = NaN
  constructor(fs: number) {
    this.eq = new Biquad(fs)
    this.sc = new Biquad(fs)
  }
  /** The EQ at the gain now (redesigned when it moved by more than 0.1 dB). */
  update(): void {
    if (Math.abs(this.gainDb - this.applied) < 0.1) return
    this.applied = this.gainDb
    this.eq.set(this.type, this.freq, this.q, this.gainDb)
  }
  reset(): void {
    this.eq.reset()
    this.sc.reset()
    this.env = 0
    this.gainDb = 0
    this.applied = NaN
  }
}

/**
 * Dynamic EQ: two bands; each has a sidechain filter (LPF, BPF or HPF for Low Shelf, Bell, Hi Shelf)
 * at its FREQUENCY and Q. When the sidechain is ABOVE (or BELOW) THRESHOLD, the band's EQ cuts (x:1)
 * or boosts (1:x) by RATIO, like a compressor or expander on that band (RM p150). SIDECHAIN LISTEN:
 * the band's sidechain signal is heard instead. FAST: 1 ms / 60 ms, SLOW: 1 ms / 400 ms, AUTO: by
 * frequency. TODO(verify) the times
 */
class DynamicEq extends PremiumProc {
  private b = [new DynBand(this.fs), new DynBand(this.fs)]
  protected setup(): void {
    this.b.forEach((b, k) => {
      const key = (s: string) => `${k + 1} ${s}`
      b.on = this.on(key('ON'))
      b.listen = this.on(key('SC LISTEN'), 'OFF')
      const t = String(this.p[key('TYPE')] ?? 'Bell')
      b.type = t === 'Low Shelf' ? 'lshelf' : t === 'Hi Shelf' ? 'hshelf' : 'peak'
      b.freq = this.n(key('FREQUENCY'), k ? 5000 : 100)
      b.q = this.n(key('Q'), 5)
      b.thr = this.n(key('THRESHOLD'), -30)
      b.slope = dynEqSlope(String(this.p[key('RATIO')] ?? '1.00:1'))
      b.above = (this.p[key('MODE')] ?? 'ABOVE') === 'ABOVE'
      b.sc.set(b.type === 'lshelf' ? 'lpf' : b.type === 'hshelf' ? 'hpf' : 'bpf', b.freq, b.type === 'peak' ? b.q : Math.SQRT1_2)
      const ar = String(this.p[key('ATK/REL')] ?? 'FAST')
      const [a, r] = ar === 'SLOW' ? [0.001, 0.4] : ar === 'AUTO' ? [Math.min(0.02, Math.max(0.0005, 2 / b.freq)), Math.min(0.5, Math.max(0.03, 30 / b.freq))] : [0.001, 0.06]
      b.att = Math.exp(-1 / (a * this.fs))
      b.rel = Math.exp(-1 / (r * this.fs))
      b.applied = NaN
      b.update()
    })
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const [b1, b2] = this.b
    const listen = (b1.on && b1.listen) || (b2.on && b2.listen)
    for (let i = 0; i < frames; i++) {
      const v = x[i]
      let y = v
      let heard = 0
      const key = this.linkMid ? this.linkMid[i] : v
      for (const b of this.b) {
        if (!b.on) continue
        const s = b.sc.run(key)
        if (b.listen) heard += s
        const a = s < 0 ? -s : s
        b.env = a > b.env ? a + (b.env - a) * b.att : a + (b.env - a) * b.rel
        if ((i & 15) === 0) {
          const lvl = b.env > 1e-9 ? 20 * Math.log10(b.env) : -180
          const d = b.above ? lvl - b.thr : b.thr - lvl
          b.gainDb = d > 0 ? Math.max(-DYN_EQ_RANGE, Math.min(DYN_EQ_RANGE, d * b.slope)) : 0
          b.update()
        }
        y = b.eq.run(y)
      }
      out[i] = listen ? heard : y
    }
  }
  bandGains(): [number, number] {
    return [this.b[0].on ? this.b[0].gainDb : 0, this.b[1].on ? this.b[1].gainDb : 0]
  }
  reset(): void {
    for (const b of this.b) b.reset()
  }
}

/** Auto release (a1, a2, RM p151): from `fast` while the reduction comes and goes, to `slow` while it holds. */
function recovery(v: PremiumValue | undefined, d: number): number | [number, number] {
  if (v === 'a1') return [0.1, 2]
  if (v === 'a2') return [0.05, 5]
  const m = /^(\d+)ms$/.exec(String(v ?? ''))
  return m ? Number(m[1]) / 1000 : d
}

/**
 * Buss Comp 369: INPUT ADJUST raises the input and lowers the output by the same amount (RM p151),
 * then the compressor (THRESHOLD, RATIO, RECOVERY, GAIN before the limiter) and the limiter
 * (THRESHOLD, ATTACK 2/4 ms, RECOVERY). The compressor attack is not given: 5 ms. TODO(verify)
 */
class BussComp369 extends PremiumProc {
  private comp = new Compressor(this.fs)
  private lim = new Compressor(this.fs)
  protected meters(): Compressor[] {
    return [this.comp, this.lim]
  }
  private inG = 1
  private compOn = true
  private limOn = true
  private makeup = 1
  private compRel: number | [number, number] = 0.1
  private limRel: number | [number, number] = 0.1
  private compAtt = 0.005
  private limAtt = 0.002
  /** How long the reduction has held (0-1), for the auto releases. */
  private hold = [0, 0]
  /** The holds the release times were last worked out for. */
  private holdSet = [-1, -1]
  private holdRate = 0
  /** LINK (STEREO only): off, each side hears itself. */
  protected det(v: number, i: number, gain = 1): number {
    return this.p.LINK === 'OFF' ? (v < 0 ? -v : v) : super.det(v, i, gain)
  }
  protected setup(): void {
    this.inG = dbGain(this.n('INPUT ADJUST'))
    this.compOn = this.on('COMP IN')
    this.limOn = this.on('LIMIT IN')
    this.comp.thr = this.n('COMP THRESHOLD', -20)
    this.comp.ratio = Number(String(this.p['COMP RATIO'] ?? '4:1').split(':')[0]) || 4
    this.comp.knee = 4
    this.makeup = dbGain(this.n('COMP GAIN'))
    this.lim.thr = this.n('LIMIT THRESHOLD', -10)
    this.lim.ratio = 1000
    this.limAtt = this.p['LIMIT ATTACK'] === 'SLOW' ? 0.004 : 0.002
    this.compRel = recovery(this.p['COMP RECOVERY'], 0.1)
    this.limRel = recovery(this.p['LIMIT RECOVERY'], 0.1)
    this.holdRate = 1 / (1.5 * this.fs)
    this.holdSet = [-1, -1]
    this.times()
  }
  private times(): void {
    // only when a hold moved noticeably: setTimes costs two exponentials
    if (Math.abs(this.hold[0] - this.holdSet[0]) < 0.02 && Math.abs(this.hold[1] - this.holdSet[1]) < 0.02) return
    this.holdSet = [this.hold[0], this.hold[1]]
    const rel = (r: number | [number, number], h: number) => (typeof r === 'number' ? r : r[0] + (r[1] - r[0]) * h)
    this.comp.setTimes(this.compAtt, rel(this.compRel, this.hold[0]))
    this.lim.setTimes(this.limAtt, rel(this.limRel, this.hold[1]))
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    const back = 1 / this.inG
    const auto = typeof this.compRel !== 'number' || typeof this.limRel !== 'number'
    let reducing0 = false
    let reducing1 = false
    for (let i = 0; i < frames; i++) {
      let v = x[i] * this.inG
      let before = this.inG
      if (this.compOn) {
        const g = this.comp.gain(this.det(v, i, this.inG))
        if (g < 0.97) reducing0 = true
        v *= g * this.makeup
        before *= g * this.makeup
      }
      if (this.limOn) {
        const g = this.lim.gain(this.det(v, i, before))
        if (g < 0.97) reducing1 = true
        v *= g
      }
      out[i] = v * back
    }
    if (auto) {
      const step = this.holdRate * frames
      this.hold[0] = Math.max(0, Math.min(1, this.hold[0] + (reducing0 ? step : -4 * step)))
      this.hold[1] = Math.max(0, Math.min(1, this.hold[1] + (reducing1 ? step : -4 * step)))
      this.times()
    }
  }
  reset(): void {
    this.comp.reset()
    this.lim.reset()
    this.hold = [0, 0]
    this.holdSet = [-1, -1]
  }
}

/** The processor of a premium type, or null for an unknown name. */
export function makePremium(type: string, fs: number): PremiumProc | null {
  switch (type) {
    case 'Portico5033':
      return new Portico5033(fs)
    case 'Portico5043':
      return new Portico5043(fs)
    case 'U76':
      return new U76(fs)
    case 'Opt-2A':
      return new Opt2A(fs)
    case 'EQ-1A':
      return new Eq1A(fs)
    case 'Dynamic EQ':
      return new DynamicEq(fs)
    case 'Buss Comp 369':
      return new BussComp369(fs)
  }
  return null
}

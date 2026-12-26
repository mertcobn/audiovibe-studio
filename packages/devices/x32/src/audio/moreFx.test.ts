import { describe, expect, it } from 'vitest'
import { defaultParams, FX_DEFS, FX_TYPES, fxTypesOf, type FxType } from '../model/fx'
import { fxRun } from './fxParams'
import { FxUnit } from './fxUnit'

const FS = 44100
const Q = 128
type Sig = (n: number) => number
const sine = (f: number, a = 0.25): Sig => (n) => a * Math.sin((2 * Math.PI * f * n) / FS)

/** `sec` seconds of a type on a stereo signal, its two sides. */
function play(type: FxType, set: Record<string, number>, l: Sig, r: Sig = l, sec = 1): [Float32Array, Float32Array] {
  const params = defaultParams(type)
  for (const [k, v] of Object.entries(set)) {
    const i = FX_DEFS[type].params.findIndex((p) => p.name === k)
    expect(i, `${type} ${k}`).toBeGreaterThanOrEqual(0)
    params[i] = v
  }
  const u = new FxUnit(FS)
  u.set(fxRun({ type, params, source: 0, sourceR: 0 }, FS))
  const blocks = Math.ceil((sec * FS) / Q)
  const out: [Float32Array, Float32Array] = [new Float32Array(blocks * Q), new Float32Array(blocks * Q)]
  const a = new Float32Array(Q), b = new Float32Array(Q)
  for (let k = 0; k < blocks; k++) {
    for (let i = 0; i < Q; i++) {
      a[i] = l(k * Q + i)
      b[i] = r(k * Q + i)
    }
    u.run(a, b, a.every((v) => v === 0) && b.every((v) => v === 0))
    out[0].set(u.outL, k * Q)
    out[1].set(u.outR, k * Q)
  }
  return out
}
const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9))
const rms = (x: Float32Array, from = 0.5, to = 1) => {
  const s = x.subarray(Math.floor(x.length * from), Math.floor(x.length * to))
  return Math.sqrt(s.reduce((t, v) => t + v * v, 0) / s.length)
}
/** Level of frequency `f` in the second half, as the amplitude of a sine. */
const tone = (x: Float32Array, f: number) => {
  const n0 = x.length >> 1
  let c = 0, s = 0
  for (let n = n0; n < x.length; n++) {
    c += x[n] * Math.cos((2 * Math.PI * f * n) / FS)
    s += x[n] * Math.sin((2 * Math.PI * f * n) / FS)
  }
  return (2 * Math.hypot(c, s)) / (x.length - n0)
}
const gain = (type: FxType, set: Record<string, number>, f: number, a = 0.05) => db(tone(play(type, set, sine(f, a))[0], f) / a)
const hit: Sig = (n) => (n === 10 ? 1 : 0)

describe('the full effect list (UM 7.7.1, UM p22-29)', () => {
  it('FX 1-4 take every type, FX 5-8 the insert types', () => {
    const names = (k: number) => fxTypesOf(k).map((t) => FX_DEFS[t].name)
    for (const n of ['Chamber Reverb', 'Vintage Reverb', 'Vintage Room', 'Rhythm Delay', 'Delay / Chorus', 'Delay / Flanger', 'Modulation Delay', 'Dual Pitch', 'Sub Octaver']) expect(names(0)).toContain(n)
    const inserts = ['Dual Graphic EQ', 'Stereo TruEQ', 'Dual TruEQ', 'Dual DeEsser', 'Dual Xtec EQ1', 'Stereo Xtec EQ5', 'Dual Xtec EQ5', 'Stereo Fair Comp', 'Dual Fair Comp', 'M/S Fair Comp', 'Dual Leisure Comp', 'Dual Ultimo Comp', 'Stereo Enhancer', 'Dual Enhancer', 'Stereo Exciter', 'Dual Exciter', 'Stereo Imager', 'Edison EX1', 'Sound Maxer', 'Dual Guitar Amp', 'Dual Tube Stage', 'Sub Octaver', 'Combinator', 'Dual Combinator']
    for (const n of inserts) expect(names(0)).toContain(n)
    for (const n of inserts.slice(0, 22)) expect(names(4)).toContain(n)
    for (const n of names(4)) expect(n).not.toMatch(/Reverb|Delay|Combinator/)
  })
  it('all of them run, on both sides, and stay within bounds', () => {
    for (const type of FX_TYPES) {
      const [l, r] = play(type, {}, sine(440, 0.25), sine(330, 0.25), 1.2)
      for (const x of [l, r]) {
        expect(Number.isFinite(rms(x)), type).toBe(true)
        expect(rms(x), type).toBeGreaterThan(1e-4)
        expect(Math.max(...x.map(Math.abs)), type).toBeLessThan(4)
      }
    }
  }, 60000)
})

describe('dual types', () => {
  it('the A knobs move the left side only, the B knobs the right', () => {
    const [l, r] = play('GEQD', { 'A 1k': 12, 'B 1k': -12 }, sine(1000, 0.05))
    expect(db(tone(l, 1000) / 0.05)).toBeCloseTo(12, 0)
    expect(db(tone(r, 1000) / 0.05)).toBeCloseTo(-12, 0)
  })
})

describe('equalizers', () => {
  it('neighbours add up on the graphic EQ, the TruEQ stands where its sliders do', () => {
    const three = { '800': 9, '1k': 9, '1.25k': 9 }
    expect(gain('GEQ2', three, 1000)).toBeGreaterThan(11)
    expect(Math.abs(gain('TEQ', three, 1000) - 9)).toBeLessThan(1.5)
  })
  it('Xtec EQ5 boosts lows and highs and cuts the mids', () => {
    expect(gain('PQ5', { 'Lo Boost': 10 }, 200)).toBeGreaterThan(5)
    expect(gain('PQ5', { 'Mid Cut': 10, 'Mid Freq': 4 }, 1500)).toBeLessThan(-5)
    expect(gain('PQ5', { 'Hi Boost': 10 }, 3000)).toBeGreaterThan(5)
    expect(Math.abs(gain('PQ5', {}, 1000))).toBeLessThan(0.1)
  })
})

describe('compressors', () => {
  it('Fair Comp: turning THRESHOLD up holds the level back, linked sides together', () => {
    const quiet = play('FAC', { Threshold: 8, 'Input Gain': 0 }, sine(500, 0.5), sine(500, 0.05))
    const open = play('FAC', { Threshold: 0, 'Input Gain': 0 }, sine(500, 0.5), sine(500, 0.05))
    const dl = db(rms(quiet[0]) / rms(open[0]))
    expect(dl).toBeLessThan(-6)
    expect(db(rms(quiet[1]) / rms(open[1]))).toBeCloseTo(dl, 0)
  })
  it('M/S Fair Comp: the M knobs work on what the sides share, S on what differs', () => {
    const mono = sine(500, 0.5)
    const hold = (set: Record<string, number>, r: Sig) => rms(play('FACM', set, mono, r)[0])
    const anti: Sig = (n) => -mono(n)
    expect(db(hold({ 'M Threshold': 10 }, mono) / hold({}, mono))).toBeLessThan(-6)
    expect(db(hold({ 'S Threshold': 10 }, mono) / hold({}, mono))).toBeCloseTo(0, 1)
    expect(db(hold({ 'S Threshold': 10 }, anti) / hold({}, anti))).toBeLessThan(-6)
  })
  it('Combinator: flat below its threshold; a band pressed alone leaves the others', () => {
    const quiet = { Threshold: 0, 'SBC': 0 }
    for (const f of [50, 200, 1000, 4000, 12000]) expect(Math.abs(gain('CMB', quiet, f)), `${f}`).toBeLessThan(0.5)
    const both: Sig = (n) => sine(60, 0.3)(n) + sine(8000, 0.3)(n)
    const set = { Threshold: -30, 'Thresh 5': 10, Ratio: 12, SBC: 0 }
    const out = play('CMB', set, both)[0]
    expect(db(tone(out, 60) / 0.3)).toBeLessThan(-10)
    expect(play('CMB', { ...set, Mix: 0 }, both)[0].at(-1)).toBeCloseTo(both(Math.ceil(FS / Q) * Q - 1), 5)
  })
})

describe('enhancers and stereo tools', () => {
  it('Enhancer: BASS and HI lift their ends; Solo lets only the effect through', () => {
    expect(gain('ENH', { 'Bass Gain': 80 }, 60)).toBeGreaterThan(3)
    expect(gain('ENH', { 'Hi Gain': 80 }, 10000)).toBeGreaterThan(3)
    expect(Math.abs(gain('ENH', {}, 1000))).toBeLessThan(0.1)
    expect(rms(play('ENH', { Solo: 1 }, sine(1000))[0])).toBeLessThan(1e-6)
  })
  it('Exciter adds harmonics above TUNE: even ones to the right of TIMBRE, odd to the left', () => {
    const at = (timbre: number, f: number) => tone(play('EXC', { Tune: 2000, Harmonics: 100, Mix: 100, Timbre: timbre }, sine(3000, 0.4))[0], f)
    expect(at(50, 6000)).toBeGreaterThan(0.01)
    expect(at(50, 6000)).toBeGreaterThan(4 * at(-50, 6000))
    expect(at(-50, 9000)).toBeGreaterThan(4 * at(50, 9000))
    expect(tone(play('EXC', { Tune: 5000, Mix: 0 }, sine(300))[0], 300)).toBeCloseTo(0.25, 2)
  })
  it('Imager: BALANCE goes from mono only to stereo only, the pans move each', () => {
    const l = sine(500), r = sine(900)
    const mono = play('IMG', { Balance: -100 }, l, r)
    expect(rms(mono[0].map((v, i) => v - mono[1][i]))).toBeLessThan(1e-6)
    const side = play('IMG', { Balance: 100 }, l, r)
    expect(rms(side[0].map((v, i) => v + side[1][i]))).toBeLessThan(1e-6)
    const panned = play('IMG', { 'Mono Pan': 100 }, l, l)
    expect(rms(panned[0])).toBeLessThan(1e-6)
    expect(rms(panned[1])).toBeGreaterThan(0.1)
  })
  it('Edison: ST SPREAD widens or narrows, M/S in and out swap the format', () => {
    const l = sine(500), r = sine(900)
    const diff = (x: [Float32Array, Float32Array]) => rms(x[0].map((v, i) => v - x[1][i]))
    const flat = play('EDI', {}, l, r)
    expect(rms(flat[0].map((v, i) => v - l(i)))).toBeLessThan(1e-5)
    expect(diff(play('EDI', { 'ST Spread': 50 }, l, r))).toBeGreaterThan(1.5 * diff(flat))
    expect(diff(play('EDI', { 'ST Spread': -50 }, l, r))).toBeLessThan(1e-5)
    expect(rms(play('EDI', { Out: 1 }, l, l)[1])).toBeLessThan(1e-6)
  })
  it('Sound Maxer: LO CONTOUR and PROCESS lift lows and highs', () => {
    expect(gain('SON', { 'A Lo Contour': 10 }, 50)).toBeGreaterThan(4)
    expect(gain('SON', { 'A Process': 10 }, 8000)).toBeGreaterThan(4)
    expect(Math.abs(gain('SON', {}, 1000))).toBeLessThan(0.5)
  })
  it('Sub Octaver: OCT-1 and OCT-2 add one and two octaves below', () => {
    const out = (set: Record<string, number>) => play('SUB', { 'A Range': 1, 'A Dry': 0, ...set }, sine(200, 0.4))[0]
    expect(tone(out({ 'A Oct -1': 100 }), 100)).toBeGreaterThan(0.1)
    expect(tone(out({ 'A Oct -2': 100 }), 50)).toBeGreaterThan(0.1)
    expect(rms(out({}))).toBeLessThan(1e-6)
  })
})

describe('delays and reverbs', () => {
  const echoAt = (x: Float32Array, ms: number) => Math.max(...x.subarray(Math.round((ms / 1000) * FS), Math.round((ms / 1000) * FS) + 40).map(Math.abs))
  it('Rhythm Delay: four taps at the base time and its three factors', () => {
    const x = play('4TAP', { Time: 400, 'Gain Base': 100, 'Factor A': 2, 'Gain A': 100, 'Factor B': 4, 'Gain B': 0, 'Factor C': 7, 'Gain C': 100, Feed: 0, Spread: 0 }, hit, hit, 1)[0]
    for (const ms of [200, 400, 800]) expect(echoAt(x, ms), `${ms}`).toBeGreaterThan(0.05)
    expect(echoAt(x, 600)).toBeLessThan(0.01)
  })
  it('Delay / Chorus: BALANCE at one end is the delay alone, the right side at its pattern', () => {
    const [l, r] = play('D/CR', { Time: 400, Pattern: 3, Balance: 0, Feed: 0, 'X-Feed': 0, Mix: 100 }, hit, hit, 0.6)
    expect(echoAt(l, 400)).toBeGreaterThan(0.1)
    expect(echoAt(r, 200)).toBeGreaterThan(0.1)
    expect(echoAt(l, 10)).toBeLessThan(0.01)
  })
  it('Modulation Delay: serial feeds the reverb with the echoes, parallel with the sound', () => {
    const set = { Time: 500, Feed: 0, Depth: 0, Balance: 100, Mix: 100 }
    const early = (routing: number) => rms(play('MODD', { ...set, Setup: routing }, hit, hit, 0.4)[0], 0, 1)
    expect(early(0)).toBeGreaterThan(1e-4)
    expect(early(1)).toBeLessThan(1e-6)
  })
  it('the reverbs ring as long as DECAY says, after PRE DELAY; reflections come on their own', () => {
    for (const type of ['CHAM', 'VREV', 'VRM'] as const) {
      const tail = (d: number) => rms(play(type, { Decay: d }, hit, hit, 2)[0], 0.5, 1)
      expect(db(tail(4) / tail(0.5)), type).toBeGreaterThan(15)
    }
    const x = play('CHAM', { 'Refl L': 300, 'Refl Gain L': 100, 'Pre Delay': 200, Decay: 0.3 }, hit, hit, 0.5)
    expect(echoAt(x[0], 300)).toBeGreaterThan(3 * echoAt(x[1], 300))
  })
  it('Dual Pitch: each side its own shift', () => {
    const [l, r] = play('PITD', { 'A Semi': 12, 'B Semi': -12, 'A Pan': -100, 'B Pan': 100 }, sine(400))
    expect(tone(l, 800)).toBeGreaterThan(3 * tone(l, 400))
    expect(tone(r, 200)).toBeGreaterThan(3 * tone(r, 400))
  })
})

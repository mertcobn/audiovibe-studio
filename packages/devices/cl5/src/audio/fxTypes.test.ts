// The effect types other than the reverbs (fxTypes.ts): every type makes its sound from its
// starting values, stays finite and quiet on silence, and its main knobs do what their names say
// (RM p140-143, Data List p261-273).
import { describe, expect, it } from 'vitest'
import { createEffect, EFFECT_TYPES } from '../model/effect'
import { isReverbType } from '../model/reverb'
import { makeFx, type FxBase } from './fxTypes'
import { fastest } from './timing'

const FS = 48000
const Q = 128
const OTHER = EFFECT_TYPES.map((t) => t.type).filter((t) => !isReverbType(t))

function make(type: string, set: Record<string, number | string> = {}, solo: string[] = []): FxBase {
  const fx = makeFx(type, FS)!
  fx.configure({ kind: 'fx', type, params: { ...createEffect(type).params, ...set }, solo })
  return fx
}

/** Runs blocks of (L, R) through the effect; returns L and R. */
function render(fx: FxBase, L: Float32Array, R: Float32Array = L): [Float32Array, Float32Array] {
  const oL = new Float32Array(L.length)
  const oR = new Float32Array(L.length)
  for (let p = 0; p < L.length; p += Q) {
    const a = L.subarray(p, p + Q)
    const b = R.subarray(p, p + Q)
    let silent = true
    for (let i = 0; i < Q; i++) if (a[i] !== 0 || b[i] !== 0) silent = false
    fx.process(a, b, oL.subarray(p, p + Q), oR.subarray(p, p + Q), Q, silent)
  }
  return [oL, oR]
}

const sec = (s: number) => Math.round((s * FS) / Q) * Q
function noise(s: number, seed = 1, amp = 0.3): Float32Array {
  const x = new Float32Array(sec(s))
  let v = seed
  for (let i = 0; i < x.length; i++) {
    v = (v * 1664525 + 1013904223) >>> 0
    x[i] = (v / 2 ** 31 - 1) * amp
  }
  return x
}
const sine = (f: number, s: number, amp = 0.3) => Float32Array.from({ length: sec(s) }, (_, i) => amp * Math.sin((2 * Math.PI * f * i) / FS))
const impulse = (s: number) => {
  const x = new Float32Array(sec(s))
  x[0] = 1
  return x
}
const rms = (x: Float32Array, a = 0, b = x.length) => {
  let e = 0
  for (let i = a; i < b; i++) e += x[i] * x[i]
  return Math.sqrt(e / Math.max(1, b - a))
}
const db = (v: number) => 20 * Math.log10(v + 1e-12)
const first = (x: Float32Array, thr = 0.05) => x.findIndex((v) => Math.abs(v) > thr)
/** Zero crossings per second: the pitch of a sine. */
function freqOf(x: Float32Array, a: number, b: number): number {
  let n = 0
  for (let i = a + 1; i < b; i++) if (x[i - 1] < 0 && x[i] >= 0) n++
  return (n * FS) / (b - a)
}

describe('every other effect type (fxTypes.ts)', () => {
  it('there is a processor for each of the 46 types', () => {
    expect(OTHER).toHaveLength(46)
    for (const t of OTHER) expect(makeFx(t, FS), t).not.toBeNull()
  })

  it('silence in: exactly silence out, nothing computed', () => {
    for (const t of OTHER) {
      const [L, R] = render(make(t), new Float32Array(sec(0.2)))
      expect(L.every((v) => v === 0) && R.every((v) => v === 0), t).toBe(true)
    }
  })

  it('loud noise in: finite, bounded output; the tail dies away to exact silence', { timeout: 120000 }, () => {
    const bad: string[] = []
    for (const t of OTHER) {
      const fx = make(t)
      const x = new Float32Array(sec(12))
      x.set(noise(1, 3, 1))
      const [L, R] = render(fx, x)
      for (const v of [...L, ...R]) if (!Number.isFinite(v) || Math.abs(v) > 4) throw new Error(`${t}: ${v}`)
      if (!L.subarray(sec(11.5)).every((v) => v === 0) || fx.active) bad.push(t)
    }
    expect(bad).toEqual([])
  })

  it('the starting values make a sound (all but FREEZE, which needs REC and PLAY)', () => {
    for (const t of OTHER.filter((x) => x !== 'FREEZE')) {
      const [L, R] = render(make(t), noise(0.5))
      expect(db(rms(L, sec(0.2)) + rms(R, sec(0.2))), t).toBeGreaterThan(-40)
    }
  })
})

describe('delays', () => {
  it('MONO DELAY: DELAY 100 ms, FB. GAIN 50 %: the click comes after 100 ms, then repeats half as loud', () => {
    const [L] = render(make('MONO DELAY', { DELAY: 100, 'FB. GAIN': 50, 'HI. RATIO': 1 }), impulse(0.5))
    expect(first(L)).toBe(4800)
    expect(Math.abs(L[9600])).toBeCloseTo(0.5, 1)
  })

  it('STEREO DELAY: L and R have their own times', () => {
    const [L, R] = render(make('STEREO DELAY', { 'DELAY L': 50, 'DELAY R': 150 }), impulse(0.3))
    expect(first(L)).toBe(2400)
    expect(first(R)).toBe(7200)
  })

  it('ECHO: L->R FBG sends the left repeats to the right', () => {
    const left = impulse(0.6)
    const [, R] = render(make('ECHO', { 'DELAY L': 10, 'DELAY R': 10, 'FB.DLY L': 100, 'FB.DLY R': 100, 'L->R FBG': 80, 'FB. G L': 0, 'FB. G R': 0 }), left, new Float32Array(left.length))
    expect(first(R)).toBeGreaterThan(4800)
  })

  it('DELAY LCR: three taps at their times and levels', () => {
    const [L, R] = render(make('DELAY LCR', { 'DELAY L': 20, 'DELAY C': 40, 'DELAY R': 60, 'LEVEL L': 100, 'LEVEL C': 100, 'LEVEL R': 100, 'FB. GAIN': 0 }), impulse(0.2))
    expect(first(L)).toBe(960)
    expect(first(R)).toBe(1920)
    expect(Math.abs(L[1920])).toBeGreaterThan(0.5)
    expect(Math.abs(R[2880])).toBeGreaterThan(0.9)
  })
})

describe('modulation', () => {
  /** How much the level changes over time (block RMS spread, dB). */
  const swing = (x: Float32Array) => {
    const v: number[] = []
    for (let p = sec(0.3); p + 2400 <= x.length; p += 2400) v.push(db(rms(x, p, p + 2400)))
    return Math.max(...v) - Math.min(...v)
  }
  it('TREMOLO: the level goes up and down by DEPTH', () => {
    expect(swing(render(make('TREMOLO', { 'FREQ.': 4, DEPTH: 100 }), sine(1000, 1.5))[0])).toBeGreaterThan(10)
    expect(swing(render(make('TREMOLO', { 'FREQ.': 4, DEPTH: 0 }), sine(1000, 1.5))[0])).toBeLessThan(0.5)
  })

  it('AUTO PAN: the sound moves between L and R', () => {
    const [L, R] = render(make('AUTO PAN', { 'FREQ.': 2, DEPTH: 100 }), sine(1000, 1.5))
    expect(swing(L)).toBeGreaterThan(6)
    expect(swing(R)).toBeGreaterThan(6)
  })

  it('CHORUS, FLANGE, SYMPHONIC, PHASER: a sine comes out moving (not a fixed copy)', () => {
    for (const [t, set] of [
      ['CHORUS', { 'FREQ.': 2, 'PM DEPTH': 100, 'AM DEPTH': 50 }],
      ['FLANGE', { 'FREQ.': 2, DEPTH: 100, 'FB. GAIN': 60 }],
      ['SYMPHONIC', { 'FREQ.': 2, DEPTH: 100 }],
      ['PHASER', { 'FREQ.': 2, DEPTH: 100, OFFSET: 30, 'FB. GAIN': 60 }],
    ] as const)
      expect(swing(render(make(t, set), sine(1500, 1.5))[0]), t).toBeGreaterThan(1)
  })

  it('RING MOD.: 1 kHz times a 300 Hz oscillator gives 700 and 1300 Hz, no 1 kHz', () => {
    const [L] = render(make('RING MOD.', { SOURCE: 'OSC', 'OSC FREQ': 300, 'FM DEPTH': 0 }), sine(1000, 0.5))
    const at = (f: number) => {
      let re = 0
      let im = 0
      for (let i = sec(0.1); i < L.length; i++) {
        re += L[i] * Math.cos((2 * Math.PI * f * i) / FS)
        im += L[i] * Math.sin((2 * Math.PI * f * i) / FS)
      }
      return Math.hypot(re, im)
    }
    expect(at(700)).toBeGreaterThan(at(1000) * 20)
    expect(at(1300)).toBeGreaterThan(at(1000) * 20)
  })

  it('MOD.FILTER LPF and MULTI FILTER: the highs are cut', () => {
    const hi = sine(8000, 0.5)
    expect(rms(render(make('MOD.FILTER', { TYPE: 'LPF', OFFSET: 10, DEPTH: 0, LEVEL: 100 }), hi)[0], sec(0.2))).toBeLessThan(rms(hi) * 0.1)
    expect(rms(render(make('MULTI FILTER', { 'TYPE 1': 'LPF', 'FREQ. 1': 300, 'LEVEL 1': 100, 'LEVEL 2': 0, 'LEVEL 3': 0 }), hi)[0], sec(0.2))).toBeLessThan(rms(hi) * 0.05)
  })

  it('DYNA.FILTER: a louder input opens the filter (DIR. UP)', () => {
    const lvl = (amp: number) => rms(render(make('DYNA.FILTER', { TYPE: 'LPF', SENSE: 100, 'DIR.': 'UP', OFFSET: 0, LEVEL: 100 }), sine(5000, 0.5, amp))[0], sec(0.2)) / amp
    expect(lvl(0.5)).toBeGreaterThan(lvl(0.001) * 3)
  })

  it('ROTARY: FAST moves the sound more than STOP', () => {
    const s = (speed: string, rotate: string) => swing(render(make('ROTARY', { ROTATE: rotate, SPEED: speed, FAST: 6, ACCEL: 10 }), sine(3000, 1.5))[0])
    expect(s('FAST', 'START')).toBeGreaterThan(s('SLOW', 'STOP') + 2)
  })
})

describe('pitch', () => {
  it('HQ.PITCH +12: 500 Hz comes out at 1 kHz; -12 at 250 Hz', () => {
    const up = render(make('HQ.PITCH', { PITCH: 12, FINE: 0, DELAY: 0, 'FB. GAIN': 0 }), sine(500, 1))[0]
    expect(freqOf(up, sec(0.3), sec(1))).toBeGreaterThan(900)
    expect(freqOf(up, sec(0.3), sec(1))).toBeLessThan(1100)
    const down = render(make('HQ.PITCH', { PITCH: -12, FINE: 0, DELAY: 0, 'FB. GAIN': 0 }), sine(500, 1))[0]
    expect(freqOf(down, sec(0.3), sec(1))).toBeGreaterThan(220)
    expect(freqOf(down, sec(0.3), sec(1))).toBeLessThan(280)
  })

  it('DUAL PITCH: PAN 1 L63 puts voice 1 on the left only', () => {
    const [L, R] = render(make('DUAL PITCH', { 'PITCH 1': 7, 'LEVEL 1': 100, 'PAN 1': -63, 'LEVEL 2': 0 }), sine(500, 0.5))
    expect(rms(L, sec(0.2))).toBeGreaterThan(rms(R, sec(0.2)) * 20)
  })
})

describe('early reflections and combinations', () => {
  it('EARLY REF.: a click comes back as a set of reflections after INI. DLY', () => {
    const [L] = render(make('EARLY REF.', { 'INI. DLY': 20, ROOMSIZE: 2, 'ER NUM.': 19, 'FB GAIN': 0 }), impulse(0.5))
    expect(first(L, 0.01)).toBeGreaterThan(960)
    let peaks = 0
    for (let i = 1; i < L.length; i++) if (Math.abs(L[i]) > 0.01 && Math.abs(L[i - 1]) <= 0.01) peaks++
    expect(peaks).toBeGreaterThan(5)
  })

  it('REVERSE GATE: the reflections grow louder, GATE REVERB / EARLY REF. fall', () => {
    const shapeOf = (t: string) => {
      const [L] = render(make(t, { TYPE: t === 'EARLY REF.' ? 'S-Hall' : t === 'REVERSE GATE' ? 'Type-B' : 'Type-A', ROOMSIZE: 5, 'INI. DLY': 0, LIVENESS: 3, DIFF: 0 }), impulse(0.6))
      const end = L.findLastIndex((v) => Math.abs(v) > 1e-3)
      const mid = Math.floor(end / 2)
      return rms(L, mid, end) / rms(L, 0, mid)
    }
    expect(shapeOf('REVERSE GATE')).toBeGreaterThan(1)
    expect(shapeOf('EARLY REF.')).toBeLessThan(1)
  })

  it('REV+CHORUS, DELAY->REV …: a long tail after the input stops', () => {
    for (const t of ['REV+CHORUS', 'REV->FLANGE', 'REV->PAN', 'DELAY+REV', 'DELAY->REV']) {
      const x = new Float32Array(sec(2))
      x.set(noise(0.5))
      const [L] = render(make(t, { 'REV TIME': 2000 }), x)
      expect(db(rms(L, sec(0.8), sec(1.2))), t).toBeGreaterThan(-50)
    }
  })
})

describe('distortion, dynamics, EQ', () => {
  /** Power of harmonics 2-6 of the 500 Hz tone against the tone itself (Goertzel). */
  const harm = (x: Float32Array) => {
    const pw = (f: number) => {
      const w = (2 * Math.PI * f) / FS
      let s1 = 0
      let s2 = 0
      for (let i = sec(0.1); i < x.length; i++) {
        const s0 = x[i] + 2 * Math.cos(w) * s1 - s2
        s2 = s1
        s1 = s0
      }
      return s1 * s1 + s2 * s2 - 2 * Math.cos(w) * s1 * s2
    }
    let h = 0
    for (let k = 2; k <= 6; k++) h += pw(500 * k)
    return h / (pw(500) + 1e-20)
  }
  it('DISTORTION and AMP SIMULATE: more DRIVE, more harmonics', () => {
    for (const t of ['DISTORTION', 'AMP SIMULATE', 'DIST->DELAY'])
      expect(harm(render(make(t, { DRIVE: 80, 'DLY.BAL': 0 }), sine(500, 0.5))[0]), t).toBeGreaterThan(harm(render(make(t, { DRIVE: 0, 'DLY.BAL': 0 }), sine(500, 0.5))[0]) * 3)
  })

  it('COMP260S: a loud tone is turned down by RATIO above THRE.', () => {
    const out = render(make('COMP260S', { 'THRE.': -30, RATIO: 10, ATTACK: 1, RELEASE: 50, OUTPUT: 0, KNEE: 'HARD' }), sine(1000, 0.5, 0.5))[0]
    expect(db(rms(out, sec(0.2)))).toBeLessThan(db(rms(sine(1000, 0.5, 0.5))) - 15)
  })

  it('COMP276: more INPUT, more compression; OUTPUT sets the level', () => {
    const lvl = (input: number, output: number) => db(rms(render(make('COMP276', { 'INPUT 1': input, 'OUTPUT 1': output, 'RATIO 1': '20:1', 'ATTACK 1': 0.1, RELEASE1: 50 }), sine(1000, 0.5, 0.5))[0], sec(0.2)))
    expect(lvl(0, 0)).toBeLessThan(db(0.5 * Math.SQRT1_2) - 6)
    expect(lvl(0, -10)).toBeCloseTo(lvl(0, 0) - 10, 0)
  })

  it('EQUALIZER601: MID1 +12 dB at 1 kHz boosts 1 kHz', () => {
    const out = render(make('EQUALIZER601', { 'MID1 SW': 'ON', 'MID1 F': 1000, 'MID1 Q': 1, 'MID1 G': 12 }), sine(1000, 0.5, 0.05))[0]
    expect(db(rms(out, sec(0.2))) - db(0.05 * Math.SQRT1_2)).toBeCloseTo(12, 0)
  })

  it('M.BAND COMP: a loud low band is compressed; SOLO HIGH leaves only the highs', () => {
    const lows = sine(80, 0.6, 0.5)
    const c = render(make('M.BAND COMP', { 'LOW THRE': -30, 'LOW RAT': '20:1', 'LOW ATK': 1, 'LOW REL': 50, 'LOW BYP': 'OFF', 'MAKE UP': 'OFF', CEILING: 'OFF' }), lows)[0]
    expect(db(rms(c, sec(0.3)))).toBeLessThan(db(rms(lows)) - 10)
    const solo = render(make('M.BAND COMP', { CEILING: 'OFF' }, ['HIGH']), lows)[0]
    expect(db(rms(solo, sec(0.3)))).toBeLessThan(db(rms(lows)) - 30)
  })

  it('GAIN REDUCTION meters: COMP260/276 report per channel, M.BAND per band, then start again', () => {
    const loud = sine(1000, 0.3, 0.5)
    const c260 = make('COMP260', { 'THRE.1': -30, RATIO1: 10, 'THRE.2': -30, RATIO2: 10 })
    render(c260, loud, new Float32Array(loud.length))
    const [g1, g2] = c260.takeGr()
    expect(g1).toBeLessThan(-10)
    expect(g2).toBe(0)
    expect(c260.takeGr()).toEqual([0, 0])
    const s = make('COMP276S', { RATIO: '20:1' })
    render(s, loud)
    expect(s.takeGr()).toHaveLength(1)
    expect(s.takeGr()[0]).toBe(0)
    render(s, loud)
    expect(s.takeGr()[0]).toBeLessThan(-6)
    const mb = make('M.BAND COMP', { 'LOW THRE': -30, 'LOW RAT': '20:1', 'LOW BYP': 'OFF', 'MID THRE': 0, 'HI. THRE': 0 })
    render(mb, sine(80, 0.3, 0.5))
    const [lo, mid, hi] = mb.takeGr()
    expect(lo).toBeLessThan(-10)
    expect(mid).toBeGreaterThan(-1)
    expect(hi).toBeGreaterThan(-1)
    expect(make('MONO DELAY').takeGr()).toEqual([])
  })

  it('OPENDECK: REC LVL drives the tape into saturation', () => {
    const clean = render(make('OPENDECK', { 'REC LVL': -20, 'REPR LVL': 20 }), sine(500, 0.5))[0]
    const hot = render(make('OPENDECK', { 'REC LVL': 18, 'REPR LVL': -18 }), sine(500, 0.5))[0]
    expect(harm(hot)).toBeGreaterThan(harm(clean) * 3)
  })
})

describe('FREEZE (RM p141-142)', () => {
  it('REC records the input; PLAY plays it back with no input', () => {
    const fx = make('FREEZE', { 'REC MODE': 'MANUAL', 'PLY MODE': 'CONTI.', START: 0, END: 500, LOOP: 0, 'LOOP NUM': 0, PITCH: 0, FINE: 0 }, ['REC'])
    render(fx, sine(440, 0.6))
    fx.configure({ kind: 'fx', type: 'FREEZE', params: { ...createEffect('FREEZE').params, 'PLY MODE': 'CONTI.', START: 0, END: 500, 'LOOP NUM': 0 }, solo: ['PLAY'] })
    const [L] = render(fx, new Float32Array(sec(0.4)))
    expect(db(rms(L, 0, sec(0.4)))).toBeGreaterThan(-20)
    expect(freqOf(L, 0, sec(0.4))).toBeCloseTo(440, -1)
  })
})

it('fast enough: all 46 types together, 1 s of stereo noise, under a fifth of real time each on average', { timeout: 60000 }, () => {
  const x = noise(1)
  const ms = fastest(200 * OTHER.length, () => { for (const t of OTHER) render(make(t), x, x) })
  expect(ms / OTHER.length).toBeLessThan(200)
})

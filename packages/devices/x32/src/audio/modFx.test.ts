// Every knob of every X32 effect changes the sound, and the modulation effects do with it what the manual says (UM 4).
import { describe, expect, it } from 'vitest'
import { defaultParams, FX_DEFS, FX_TYPES, type FxType } from '../model/fx'
import { fxRun } from './fxParams'
import { FxUnit } from './fxUnit'
import { moodWave } from './modFx'

const FS = 48000
const Q = 128
type Out = [Float32Array, Float32Array]

const signal = ((): Out => {
  const n = Math.round((1.1 * FS) / Q) * Q
  const out: Out = [new Float32Array(n), new Float32Array(n)]
  let seed = 7
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31 - 1
  for (let i = 0; i < n; i++) {
    const t = i / FS
    for (const k of [0, 1])
      out[k][i] = t < 0.3 ? rnd() * (t < 0.15 ? 0.12 : 0.5) : t < 0.6 ? 0.45 * Math.sin(2 * Math.PI * (200 + 110 * k) * t) + 0.25 * Math.sin(2 * Math.PI * (3000 + 4000 * k) * t) : t < 0.88 ? rnd() * 0.004 : 0
  }
  out[0][Math.round(0.9 * FS)] = out[1][Math.round(0.92 * FS)] = 0.9
  return out
})()

/** `set`: by name, or by place for the names that a type has twice. */
function play(type: FxType, set: Record<string, number>, [l, r]: Out = signal): Out {
  const params = defaultParams(type)
  for (const [k, v] of Object.entries(set)) {
    const i = /^#/.test(k) ? Number(k.slice(1)) : FX_DEFS[type].params.findIndex((p) => p.name === k)
    expect(i, `${type} ${k}`).toBeGreaterThanOrEqual(0)
    params[i] = v
  }
  const u = new FxUnit(FS)
  u.set(fxRun({ type, params, source: 0, sourceR: 0 }, FS))
  const out: Out = [new Float32Array(l.length), new Float32Array(l.length)]
  for (let p = 0; p < l.length; p += Q) {
    const [a, b] = [l.subarray(p, p + Q), r.subarray(p, p + Q)]
    u.run(a, b, a.every((v) => v === 0) && b.every((v) => v === 0))
    out[0].set(u.outL, p)
    out[1].set(u.outR, p)
  }
  return out
}
function apart(a: Out, b: Out): number {
  let d = 0
  let m = 0
  for (const k of [0, 1]) for (let i = 0; i < a[k].length; i++) {
    d += (a[k][i] - b[k][i]) ** 2
    m += (a[k][i] ** 2 + b[k][i] ** 2) / 2
  }
  return 10 * Math.log10(d / (m + 1e-20) + 1e-20)
}
const tone = (hz: number, amp: (t: number) => number, sec = 1.2): Float32Array => Float32Array.from({ length: Math.round((sec * FS) / Q) * Q }, (_, i) => amp(i / FS) * Math.sin((2 * Math.PI * hz * i) / FS))
const quiet = (x: Float32Array) => new Float32Array(x.length)
const rms = (x: Float32Array, a = 0, b = x.length / FS) => {
  const s = x.subarray(Math.round(a * FS), Math.round(b * FS))
  return Math.sqrt(s.reduce((t, v) => t + v * v, 0) / s.length)
}
const db = (v: number) => 20 * Math.log10(v + 1e-12)
/** The level of a tone in windows of 10 ms. */
const levels = (x: Float32Array, from = 0.2) => {
  const n = FS / 100
  const at: number[] = []
  for (let p = Math.round(from * FS); p + n <= x.length; p += n) at.push(rms(x.subarray(p, p + n)))
  return at
}

describe('every knob is heard', () => {
  for (const type of FX_TYPES)
    it(FX_DEFS[type].name, { timeout: 60000 }, () => {
      const knobs = FX_DEFS[type].params
      // thirty bands of the same kind: the first and the last of them
      const each = knobs.length > 30 ? [0, 1, 30, knobs.length - 1] : knobs.map((_, i) => i)
      const ends = (i: number) => {
        const p = knobs[i]
        return p.opts ? [0, p.opts.length - 1, p.opts.length >> 1] : [p.min, p.max, p.log ? Math.sqrt(p.min * p.max) : (p.min + p.max) / 2]
      }
      let seed = 99
      const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
      const heard = (k: number) => {
        for (let n = 0; n < 60; n++) {
          const set: Record<string, number> = {}
          if (n) for (let q = 0; q < knobs.length; q++) if (q !== k && rnd() < 0.6) set[`#${q}`] = ends(q)[Math.floor(rnd() * 3)]
          const [first, ...rest] = ends(k)
          const out = play(type, { ...set, [`#${k}`]: first })
          if (rest.some((v) => apart(out, play(type, { ...set, [`#${k}`]: v })) > -60)) return true
        }
        return false
      }
      expect(each.filter((k) => !heard(k)).map((k) => knobs[k].name)).toEqual([])
    })
})

describe('both inputs are heard', () => {
  it('a sound on the right side alone comes out of every type', { timeout: 60000 }, () => {
    const right: Out = [quiet(signal[1]), signal[1]]
    // its left side is the only one processed, the right one steers it: the wah of the manual
    for (const type of FX_TYPES) expect(Math.max(...play(type, {}, right).map((x) => rms(x))), type).toBeGreaterThan(1e-4)
  })
})

describe('modulation (UM 4)', () => {
  it('Chorus: SPREAD mixes each side into the other', () => {
    const left: Out = [signal[0], quiet(signal[0])]
    const [, none] = play('CRS', { Spread: 0, Mix: 100 }, left)
    const [l, r] = play('CRS', { Spread: 100, Mix: 100 }, left)
    expect(rms(none)).toBeLessThan(1e-6)
    expect(db(rms(r) / rms(l))).toBeCloseTo(0, 0)
  })
  it('Flanger: with DEPTH L at 0 only the right side moves', () => {
    const x = tone(1000, () => 0.2)
    const [l, r] = play('FLNG', { 'Depth L': 0, 'Depth R': 50, Speed: 2, Feed: 0, Mix: 100 }, [x, x]).map((o) => levels(o))
    expect(Math.max(...l) / Math.min(...l)).toBeLessThan(1.05)
    expect(Math.max(...r) / Math.min(...r)).toBeGreaterThan(1.5)
  })
  it('Panner: PHASE 0 moves both sides together, 180 against each other', () => {
    const x = tone(1000, () => 0.2)
    const steady = (phase: number) => {
      const [l, r] = play('PAN', { Speed: 4, Phase: phase, Depth: 100, Wave: -50, 'Env Speed': 0, 'Env Depth': 0 }, [x, x]).map((o) => levels(o))
      const sum = l.map((v, i) => v + r[i])
      return Math.max(...sum) / Math.min(...sum)
    }
    expect(steady(180)).toBeLessThan(1.1)
    expect(steady(0)).toBeGreaterThan(5)
  })
  it('Panner: ENV DEPTH makes a loud sound tremble more', () => {
    const swing = (amp: number) => {
      const x = tone(1000, () => amp)
      const l = levels(play('PAN', { Speed: 4, Depth: 0, 'Env Speed': 0, 'Env Depth': 100, Attack: 10, Release: 100 }, [x, x])[0])
      return db(Math.max(...l) / Math.min(...l))
    }
    expect(swing(0.4)).toBeGreaterThan(10)
    expect(swing(0.004)).toBeLessThan(1)
  })
  it('Mood Filter: ENV MOD opens the filter with the level', () => {
    const top = (amp: number) => {
      const x = tone(3000, () => amp)
      return db(rms(play('FILT', { Depth: 0, Base: 300, Reso: 0, Mode: 0, 'Env Mod': 100, Drive: 0, Mix: 100, '4 Pole': 1 }, [x, x])[0], 0.6) / (amp * Math.SQRT1_2))
    }
    expect(top(0.4)).toBeGreaterThan(top(0.004) + 20)
  })
  it('Mood Filter: seven waves, all within ±1; the random one stays for a cycle', () => {
    for (let w = 0; w < 7; w++) for (let p = 0; p < 1; p += 0.05) expect(Math.abs(moodWave(w, p, 3))).toBeLessThanOrEqual(1)
    expect(moodWave(6, 0.1, 3)).toBe(moodWave(6, 0.9, 3))
    expect(moodWave(6, 0.1, 3)).not.toBe(moodWave(6, 0.1, 4))
  })
  it('Limiter: STEREO LINK turns both sides down, without it each one by itself', () => {
    const [loud, soft] = [tone(1000, () => 0.9), tone(500, () => 0.05)]
    const right = (link: number) => rms(play('LIM', { 'Input Gain': 12, Squeeze: 0, 'Stereo Link': link, 'Auto Gain': 0 }, [loud, soft])[1], 0.6)
    expect(db(right(0) / right(1))).toBeGreaterThan(6)
  })
  it('Dimensional Chorus: MODE M plays the same on both sides', () => {
    const names = FX_DEFS.DIMC.params.find((p) => p.name === 'Mode')!.opts!
    const [l, r] = play('DIMC', { Mode: names.findIndex((n) => n.startsWith('M')) })
    expect(Math.max(...l.map((v, i) => Math.abs(v - r[i])))).toBeLessThan(1e-6)
  })
})

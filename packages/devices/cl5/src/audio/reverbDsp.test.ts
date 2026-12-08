import { describe, expect, it } from 'vitest'
import { Reverb, type ReverbSettings } from './reverbDsp'

const FS = 48000
const BLOCK = 128

/** Runs the reverb on a signal, block by block; returns L and R. */
function render(rv: Reverb, input: Float32Array): [Float32Array, Float32Array] {
  const L = new Float32Array(input.length)
  const R = new Float32Array(input.length)
  for (let p = 0; p < input.length; p += BLOCK) {
    const blk = input.subarray(p, p + BLOCK)
    let silent = true
    for (const v of blk) if (v !== 0) silent = false
    rv.process(blk, L.subarray(p, p + BLOCK), R.subarray(p, p + BLOCK), silent)
  }
  return [L, R]
}

function make(s: Partial<ReverbSettings> = {}): Reverb {
  const rv = new Reverb(FS)
  rv.configure({ tone: 'hall', time: 2, preDelay: 0, ...s })
  return rv
}

const impulse = (sec: number) => {
  const x = new Float32Array(Math.round(sec * FS))
  x[0] = 1
  return x
}

/** Deterministic white noise, ±1 uniform (RMS 0.577). */
function noise(sec: number, seed = 1): Float32Array {
  const x = new Float32Array(Math.round(sec * FS))
  let s = seed
  for (let i = 0; i < x.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0
    x[i] = s / 2 ** 31 - 1
  }
  return x
}

const rms = (x: Float32Array, from = 0, to = x.length) => {
  let e = 0
  for (let i = from; i < to; i++) e += x[i] * x[i]
  return Math.sqrt(e / (to - from))
}
const db = (v: number) => 20 * Math.log10(v)

/** Time for the energy (Schroeder backward integration) to fall 30 dB, ×2: an RT60 estimate. */
function rt60(x: Float32Array): number {
  const e = new Float64Array(x.length)
  let acc = 0
  for (let i = x.length - 1; i >= 0; i--) e[i] = acc += x[i] * x[i]
  const t5 = e.findIndex((v) => 10 * Math.log10(v / e[0]) < -5)
  const t35 = e.findIndex((v) => 10 * Math.log10(v / e[0]) < -35)
  return ((t35 - t5) / FS) * 2
}

describe('reverb (effect racks)', () => {
  it('an impulse makes a tail; REV TIME sets how long it lasts', { timeout: 30000 }, () => {
    for (const time of [1, 2.8, 5]) {
      const [L] = render(make({ time }), impulse(time * 2 + 1))
      const t = rt60(L)
      // damping in the loops shortens it a little; the real algorithms are not modelled
      expect(t).toBeGreaterThan(time * 0.55)
      expect(t).toBeLessThan(time * 1.3)
    }
  })

  it('a longer REV TIME rings longer: 1 s < 2.8 s < 5 s', { timeout: 30000 }, () => {
    const t = [1, 2.8, 5].map((time) => rt60(render(make({ time }), impulse(11))[0]))
    expect(t[0]).toBeLessThan(t[1])
    expect(t[1]).toBeLessThan(t[2])
  })

  it('INI. DLY delays the start of the reverb', () => {
    const first = (x: Float32Array) => x.findIndex((v) => Math.abs(v) > 1e-4)
    const [a] = render(make({ preDelay: 0 }), impulse(0.5))
    const [b] = render(make({ preDelay: 0.1 }), impulse(0.5))
    expect(first(b) - first(a)).toBeGreaterThan(0.095 * FS)
    expect(first(b) - first(a)).toBeLessThan(0.105 * FS)
  })

  it('noise in: about the same level out (−3 to +2 dB), at any REV TIME', { timeout: 30000 }, () => {
    for (const tone of ['hall', 'room', 'plate'] as const)
      for (const time of [0.5, 2.8, 10]) {
        const x = noise(4)
        const [L, R] = render(make({ tone, time }), x)
        const out = (rms(L, FS * 2) + rms(R, FS * 2)) / 2
        const d = db(out / rms(x))
        expect(d, `${tone} ${time}s`).toBeGreaterThan(-3)
        expect(d, `${tone} ${time}s`).toBeLessThan(2)
      }
  })

  it('stays stable and finite at the longest REV TIME (99 s) for a minute of loud noise', () => {
    const rv = make({ time: 99 })
    const x = noise(60)
    for (let i = 0; i < x.length; i++) x[i] *= 2 // +6 dBFS peaks
    const [L, R] = render(rv, x)
    let peak = 0
    for (let i = 0; i < L.length; i++) {
      expect(Number.isFinite(L[i]) && Number.isFinite(R[i])).toBe(true)
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]))
    }
    expect(peak).toBeLessThanOrEqual(4)
    // the level does not keep growing: the last 10 s are no louder than the 10 s before
    expect(rms(L, 50 * FS)).toBeLessThan(rms(L, 40 * FS, 50 * FS) * 1.5)
  }, 60000)

  it('NaN in the input does not stay: the reverb starts again from silence', () => {
    const rv = make()
    const x = noise(0.5)
    x[1000] = NaN
    const [L] = render(rv, x)
    const [L2] = render(rv, noise(0.5, 7))
    expect(L.every((v) => Number.isFinite(v))).toBe(true)
    expect(L2.every((v) => Number.isFinite(v))).toBe(true)
    expect(rms(L2)).toBeGreaterThan(0.01)
  })

  it('silence in: nothing computed, outputs exactly zero; after a sound the tail dies away to zero', () => {
    const rv = make({ time: 1 })
    const [a] = render(rv, new Float32Array(FS))
    expect(a.every((v) => v === 0)).toBe(true)
    expect(rv.active).toBe(false)
    const x = new Float32Array(FS * 12)
    x.set(noise(0.2))
    const [L] = render(rv, x)
    expect(rms(L, 0, FS)).toBeGreaterThan(0.01)
    expect(L.subarray(FS * 11).every((v) => v === 0)).toBe(true)
    expect(rv.active).toBe(false)
  })

  it('stereo out: L and R differ (Freeverb spread)', () => {
    const [L, R] = render(make(), noise(1))
    let diff = 0
    for (let i = 0; i < L.length; i++) diff += Math.abs(L[i] - R[i])
    expect(diff / L.length).toBeGreaterThan(0.01)
  })

  it('tones: PLATE is brighter than HALL; ROOM is shorter than HALL at the same REV TIME settings', () => {
    /** Share of the energy above ~5 kHz: first difference energy over signal energy. */
    const bright = (x: Float32Array) => {
      let d = 0
      let e = 0
      for (let i = 1; i < x.length; i++) {
        d += (x[i] - x[i - 1]) ** 2
        e += x[i] ** 2
      }
      return d / e
    }
    const x = noise(2)
    const hall = render(make({ tone: 'hall' }), x)[0]
    const plate = render(make({ tone: 'plate' }), x)[0]
    expect(bright(plate)).toBeGreaterThan(bright(hall) * 1.5)
    // the first reflections of ROOM come earlier (smaller combs)
    const first = (s: Reverb) => render(s, impulse(0.2))[0].findIndex((v) => Math.abs(v) > 1e-4)
    expect(first(make({ tone: 'room' }))).toBeLessThan(first(make({ tone: 'hall' })))
  })

  it('a new REV TIME while playing does not jump: no step bigger than the signal itself makes', () => {
    const rv = make({ time: 1 })
    const x = noise(1)
    const out = new Float32Array(x.length)
    const oL = new Float32Array(BLOCK)
    const oR = new Float32Array(BLOCK)
    for (let p = 0; p < x.length; p += BLOCK) {
      if (p === FS / 2) rv.configure({ tone: 'hall', time: 8, preDelay: 0.05 })
      rv.process(x.subarray(p, p + BLOCK), oL, oR, false)
      out.set(oL, p)
    }
    let maxStep = 0
    for (let i = FS / 4; i < out.length; i++) maxStep = Math.max(maxStep, Math.abs(out[i] - out[i - 1]))
    let normal = 0
    for (let i = FS / 4 + 1; i < FS / 2; i++) normal = Math.max(normal, Math.abs(out[i] - out[i - 1]))
    expect(maxStep).toBeLessThan(normal * 2)
  })

  it('fast enough: 8 reverbs together use under a fifth of real time', { timeout: 30000 }, () => {
    const racks = Array.from({ length: 8 }, (_, i) => make({ tone: (['hall', 'room', 'plate'] as const)[i % 3], time: 3 }))
    const x = noise(5)
    const oL = new Float32Array(BLOCK)
    const oR = new Float32Array(BLOCK)
    const t0 = performance.now()
    for (let p = 0; p < x.length; p += BLOCK) for (const r of racks) r.process(x.subarray(p, p + BLOCK), oL, oR, false)
    const ms = performance.now() - t0
    expect(ms).toBeLessThan(5000 / 5)
  })
})

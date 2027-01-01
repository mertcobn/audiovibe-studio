// The FX racks: every knob of every type changes the sound, and the delays put their repeats where they say.
import { describe, expect, it } from 'vitest'
import { FX_TYPES } from '../model/rack'
import { Fx } from './fxRack'
import { fxRun } from './rackParams'

const FS = 48000
const Q = 128
type Out = [Float32Array, Float32Array]

const signal = (() => {
  let seed = 7
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31 - 1
  return Float32Array.from({ length: Math.round((1.1 * FS) / Q) * Q }, (_, i) => {
    const t = i / FS
    return t < 0.3 ? rnd() * (t < 0.15 ? 0.12 : 0.5) : t < 0.6 ? 0.45 * Math.sin(2 * Math.PI * 200 * t) + 0.25 * Math.sin(2 * Math.PI * 3000 * t) : 0
  })
})()

function play(type: string, set: Record<number, number>, x = signal): Out {
  const params = FX_TYPES[type].params.map((p, i) => set[i] ?? p.def)
  const u = new Fx(FS)
  u.set(fxRun({ type, params, on: true, src: 0, ret: 0, tempo: 0 })!)
  const out: Out = [new Float32Array(x.length), new Float32Array(x.length)]
  for (let p = 0; p < x.length; p += Q) {
    const a = x.subarray(p, p + Q)
    u.run(a, a.every((v) => v === 0))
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

describe('DM7 FX racks', () => {
  for (const [type, def] of Object.entries(FX_TYPES))
    it(`${type}: every knob is heard`, { timeout: 30000 }, () => {
      const dead = def.params.filter((p, i) => {
        if (p.name.startsWith('Accel')) return false // heard while the speed changes: below
        if (p.name === 'Sync' || p.name.startsWith('Note')) return false // they turn the delay or the speed (model/rack.test.ts)
        // what a knob needs to be heard at all: something fed back, the fast speed
        const need = (name: string, v: number): Record<number, number> => { const k = def.params.findIndex((q) => q.name === name); return k < 0 ? {} : { [k]: v } }
        const set = { ...(/Ratio|FB\. Dly/.test(p.name) ? { ...need('FB. Gain', 50), ...need('FB. Gain L', 50), ...need('FB. Gain R', 50) } : {}), ...(/Fast/.test(p.name) ? need('Speed', 1) : {}), ...(/SF Freq/.test(p.name) ? { ...need('LSF Gain', 9), ...need('HSF Gain', 9) } : {}) }
        const mid = (p.min + p.max) / 2
        const at = [p.min, p.values ? Math.round(mid) : mid, p.max].map((v) => play(type, { ...set, [i]: v }))
        return !at.some((o) => apart(at[0], o) > -60)
      })
      expect(dead.map((p) => p.name)).toEqual([])
    })
  const click = () => { const x = new Float32Array(Q * 500); x[0] = 1; return x }
  const at = (x: Float32Array, ms: number) => Math.max(...x.subarray((ms - 3) * 48, (ms + 3) * 48).map(Math.abs))
  it('Cross Delay: each side comes back on the other after its own time', () => {
    // L first: heard on the left first, after R>L
    const [l, r] = play('Cross Delay', { 0: 200, 1: 100, 2: 50, 3: 1, 4: 1, 7: 100 }, click())
    for (const [ms, here, there] of [[100, l, r], [300, r, l], [400, l, r], [600, r, l]] as const) {
      expect(at(here, ms), `${ms} ms`).toBeGreaterThan(0.05)
      expect(at(there, ms), `${ms} ms`).toBeLessThan(at(here, ms) / 100)
    }
    // L cross R: both at once
    const both = play('Cross Delay', { 0: 200, 1: 100, 3: 2, 7: 100 }, click())
    expect(at(both[0], 100)).toBeGreaterThan(0.1)
    expect(at(both[1], 200)).toBeGreaterThan(0.1)
  })
  it('Echo: left and right each at their own delay', () => {
    const [l, r] = play('Echo', { 0: 150, 1: 250, 10: 100 }, click())
    expect(at(l, 150)).toBeGreaterThan(0.05)
    expect(at(r, 250)).toBeGreaterThan(0.05)
    expect(at(r, 150)).toBeLessThan(at(l, 150) / 50)
  })
  it('Rotary Speaker: Accel is how long the horn takes to its new speed', () => {
    const p = (accel: number, speed: number) => fxRun({ type: 'Rotary Speaker', params: FX_TYPES['Rotary Speaker'].params.map((q, i) => (i === 5 ? accel : i === 14 ? speed : q.def)), on: true, src: 0, ret: 0, tempo: 0 })!
    const run = (accel: number) => {
      const u = new Fx(FS)
      const out = new Float32Array(Q * 300)
      const tone = Float32Array.from({ length: out.length }, (_, i) => Math.sin((2 * Math.PI * 3000 * i) / FS) * 0.3)
      u.set(p(accel, 0))
      for (let k = 0; k < 300; k++) {
        if (k === 100) u.set(p(accel, 1))
        u.run(tone.subarray(k * Q, (k + 1) * Q), false)
        out.set(u.outL, k * Q)
      }
      return out
    }
    expect(apart([run(0), run(0)], [run(100), run(100)])).toBeGreaterThan(-30)
  })
  it('the feedbacks at their ends stay bounded', { timeout: 30000 }, () => {
    for (const t of ['Space Simulator', 'Gate Reverb', 'Reverse Gate', 'Cross Delay', 'Tempo Cross Delay', 'Echo', 'Analog Delay Modern', 'Analog Delay Retro']) {
      for (const end of ['min', 'max'] as const) {
        const set = Object.fromEntries(FX_TYPES[t].params.flatMap((p, i) => (/FB\. ?Gain/.test(p.name) ? [[i, p[end]]] : [])))
        const [l, r] = play(t, set)
        expect(Math.max(...[l, r].map((x) => x.reduce((a, v) => Math.max(a, Number.isFinite(v) ? Math.abs(v) : 1e9), 0))), `${t} ${end}`).toBeLessThan(12)
      }
    }
  })
  it('Ping Pong Delay: the repeats go from side to side', () => {
    const names = FX_TYPES['Ping Pong Delay'].params.map((p) => p.name)
    const [l, r] = play('Ping Pong Delay', { 0: 200, [names.findIndex((n) => /Mix/.test(n))]: 100 }, click())
    for (const [ms, here, there] of [[200, l, r], [400, r, l], [600, l, r], [800, r, l]] as const) {
      expect(at(here, ms), `${ms} ms`).toBeGreaterThan(0.01)
      expect(at(there, ms), `${ms} ms`).toBeLessThan(at(here, ms) / 100)
    }
  })
})

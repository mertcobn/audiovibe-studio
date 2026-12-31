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
  u.set(fxRun({ type, params, on: true, src: 0, ret: 0 })!)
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
        const at = [p.min, (p.min + p.max) / 2, p.max].map((v) => play(type, { [i]: v }))
        return !at.some((o) => apart(at[0], o) > -60)
      })
      expect(dead.map((p) => p.name)).toEqual([])
    })
  it('Ping Pong Delay: the repeats go from side to side', () => {
    const click = new Float32Array(Q * 500)
    click[0] = 1
    const names = FX_TYPES['Ping Pong Delay'].params.map((p) => p.name)
    const [l, r] = play('Ping Pong Delay', { 0: 200, [names.findIndex((n) => /Mix/.test(n))]: 100 }, click)
    const at = (x: Float32Array, ms: number) => Math.max(...x.subarray((ms - 3) * 48, (ms + 3) * 48).map(Math.abs))
    for (const [ms, here, there] of [[200, l, r], [400, r, l], [600, l, r], [800, r, l]] as const) {
      expect(at(here, ms), `${ms} ms`).toBeGreaterThan(0.01)
      expect(at(there, ms), `${ms} ms`).toBeLessThan(at(here, ms) / 100)
    }
  })
})

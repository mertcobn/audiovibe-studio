// Every knob of every effect type changes the sound: none is only drawn.
import { describe, expect, it } from 'vitest'
import { createInitialConsole } from '../model/console'
import { EFFECT_TYPES, effectParams } from '../model/effect'
import { mountRack, setEffectType } from '../model/rack'
import { rackEffect } from '../model/rackEffect'
import { makeEffectUnit } from './rackEffect'

const FS = 48000
const Q = 128
type Set = Record<string, number | string>

/** Noise, two tones, near silence, a click: enough to move filters, gates, delays and dynamics. */
const signal = (() => {
  const n = Math.round((1.1 * FS) / Q) * Q
  const out = [new Float32Array(n), new Float32Array(n)]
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

function play(type: string, set: Set, [l, r] = signal): [Float32Array, Float32Array] {
  const c = structuredClone(createInitialConsole())
  mountRack(c, 'fx', 1, 'EFFECT')
  setEffectType(c, 1, type)
  Object.assign(c.racks.fx[0]!.fx!.params, set)
  const u = makeEffectUnit(rackEffect(c, 1)!, FS)!
  const out: [Float32Array, Float32Array] = [new Float32Array(l.length), new Float32Array(l.length)]
  for (let p = 0; p < l.length; p += Q) {
    const [a, b] = [l.subarray(p, p + Q), r.subarray(p, p + Q)]
    u.process(a, b, out[0].subarray(p, p + Q), out[1].subarray(p, p + Q), Q, a.every((v) => v === 0) && b.every((v) => v === 0))
  }
  return out
}
/** The difference of two outputs against their level, dB. */
function apart(a: Float32Array[], b: Float32Array[]): number {
  let d = 0
  let m = 0
  for (const k of [0, 1]) for (let i = 0; i < a[k].length; i++) {
    d += (a[k][i] - b[k][i]) ** 2
    m += (a[k][i] ** 2 + b[k][i] ** 2) / 2
  }
  return 10 * Math.log10(d / (m + 1e-20) + 1e-20)
}

type Knob = ReturnType<typeof effectParams>[number]
const ends = ({ spec }: Knob): (string | number)[] => (spec.kind === 'list' ? [spec.values[0], spec.values.at(-1)!, spec.values[spec.values.length >> 1]] : [spec.from, spec.to, (spec.from + spec.to) / 2])

describe('every knob is heard', () => {
  for (const t of EFFECT_TYPES.filter((x) => x.type !== 'FREEZE'))
    it(t.type, { timeout: 60000 }, () => {
      const knobs = effectParams(t.type)
      let seed = 99
      const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
      /** With the starting values; if nothing moves then, with other values of the other knobs. */
      const heard = (k: Knob) => {
        for (let n = 0; n < 60; n++) {
          const set: Set = {}
          if (n) for (const q of knobs) if (q !== k && !/^SYNC$|NOTE/.test(q.name) && rnd() < 0.6) set[q.name] = ends(q)[Math.floor(rnd() * 3)]
          const [first, ...rest] = ends(k)
          const out = play(t.type, { ...set, [k.name]: first })
          if (rest.some((v) => apart(out, play(t.type, { ...set, [k.name]: v })) > -60)) return true
        }
        return false
      }
      // SYNC and the notes only write the time that stands next to them
      expect(knobs.filter((k) => !/^SYNC$|NOTE/.test(k.name) && !heard(k)).map((k) => k.name)).toEqual([])
    })
})

describe('types that differ', () => {
  const differ = (type: string, name: string, values: (string | number)[], set: Set = {}) => {
    const outs = values.map((v) => play(type, { ...set, [name]: v }))
    for (let i = 0; i < outs.length; i++) for (let j = 0; j < i; j++) expect(apart(outs[i], outs[j]), `${type} ${name}: ${values[j]} and ${values[i]}`).toBeGreaterThan(-60)
  }
  it('STAGE is a reverb of its own', () => differ('ST REVERB', 'REV TYPE', ['Hall', 'Room', 'Stage', 'Plate']))
  it('ten amps, ten sounds', { timeout: 30000 }, () => differ('AMP SIMULATE', 'AMP TYPE', effectParams('AMP SIMULATE').flatMap((p) => (p.name === 'AMP TYPE' && p.spec.kind === 'list' ? p.spec.values : []))))
  it('AUTO PAN turns to the left and to the right', () => differ('AUTO PAN', 'DIR.', ['Turn L', 'Turn R'], { 'FREQ.': 3 }))
  it('the four decks, recording and playing', () => {
    differ('OPENDECK', 'REC DEC', ['Swss70', 'Swss78', 'Swss85', 'Amer70'], { 'REC LVL': 6 })
    differ('OPENDECK', 'REPR DEC', ['Swss70', 'Swss78', 'Swss85', 'Amer70'], { 'REC LVL': 6 })
  })
  it('REVERSE GATE grows, GATE REVERB does not', () => {
    const click = [0, 1].map(() => Float32Array.from({ length: Q * 300 }, (_, i) => (i === 10 ? 1 : 0)))
    const half = (type: string) => {
      const x = play(type, { 'INI. DLY': 0, 'FB GAIN': 0, 'DIFF.': 0 }, click)[0]
      const end = x.findLastIndex((v) => Math.abs(v) > 1e-3)
      const e = (a: number, b: number) => x.subarray(a, b).reduce((s, v) => s + v * v, 0)
      return e(end >> 1, end + 1) / e(0, end >> 1)
    }
    expect(half('REVERSE GATE')).toBeGreaterThan(1.5)
    expect(half('GATE REVERB')).toBeLessThan(half('REVERSE GATE') / 2)
  })
})

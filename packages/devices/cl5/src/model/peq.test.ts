import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { mountRack } from './rack'
import { linkGeq } from './geq'
import { applyPeq, createPeqUnit, defaultPeq, editPeq, flatPeq, peqOf, peqResponse, turnPeqBand, turnPeqFilter } from './peq'

const base = produce(createInitialConsole(), (x) => mountRack(x, 'geq', 4, '8BandPEQ'))
const a = { kind: 'geq', n: 4, u: 0 } as const
const b = { kind: 'geq', n: 4, u: 1 } as const

describe('8BandPEQ (RM p132-134)', () => {
  it('starts with the RM p132/p134 screenshot values', () => {
    const u = createPeqUnit()
    expect(u.bands.map((x) => x.freq)).toEqual([80, 160, 315, 630, 1250, 2500, 5000, 10000])
    expect(u.bands.every((x) => x.q === 4 && x.gain === 0)).toBe(true)
    expect(u.hpf).toEqual({ on: false, freq: 80, slope: -12 })
    expect(u.lpf.freq).toBe(10000)
    expect(u.notch.map((n) => [n.q, n.freq])).toEqual([[10, 100], [10, 630], [10, 4000]])
  })

  it('knobs stay in range', () => {
    const u = createPeqUnit()
    turnPeqBand(u, 0, 'gain', 100, false)
    expect(u.bands[0].gain).toBe(18)
    turnPeqBand(u, 0, 'freq', -500, false)
    expect(u.bands[0].freq).toBe(20)
    turnPeqFilter(u.lpf, 500, false)
    expect(u.lpf.freq).toBe(20000)
  })

  it('FLAT: gains to 0 dB, HPF/LPF/notch off, other values stay (RM p133 A)', () => {
    const d = produce(base, (x) =>
      editPeq(x, a, (u) => {
        u.bands[2].gain = 6
        u.bands[2].q = 2
        u.hpf.on = true
        u.notch[1].on = true
        flatPeq(u)
      }),
    )
    const u = peqOf(d, a)
    expect(u.bands[2]).toMatchObject({ gain: 0, q: 2 })
    expect(u.hpf.on || u.notch[1].on).toBe(false)
  })

  it('RACK LINK ties A and B; copy/paste and DEFAULT carry the whole unit', () => {
    const d = produce(base, (x) => {
      editPeq(x, a, (u) => void (u.bands[0].gain = 3))
      linkGeq(x, a, 'xy')
      editPeq(x, b, (u) => void (u.lpf.on = true))
    })
    expect(peqOf(d, b).bands[0].gain).toBe(3)
    expect(peqOf(d, a).lpf.on).toBe(true)
    const e = produce(base, (x) => {
      const s = createPeqUnit()
      s.bands[7].gain = -5
      applyPeq(x, a, s)
    })
    expect(peqOf(e, a).bands[7].gain).toBe(-5)
    expect(peqOf(e, b).bands[7].gain).toBe(0)
    const f = produce(e, (x) => defaultPeq(x, a))
    expect(peqOf(f, a).bands[7].gain).toBe(0)
  })

  it('graph: the filters the mixer runs; a boost shows at its frequency, the HPF cuts below its frequency', () => {
    const u = createPeqUnit()
    u.bands[3].gain = 6
    expect(peqResponse(u, 630)).toBeCloseTo(6, 1)
    u.bands[3].bypass = true
    expect(peqResponse(u, 630)).toBe(0)
    u.hpf.on = true
    expect(peqResponse(u, 40)).toBeCloseTo(-12, 0)
  })
})

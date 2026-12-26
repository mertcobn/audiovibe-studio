import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createDm7State, parseDm7State } from './state'
import { eqCurve, eqTypeOf, nextEqType, EQ_TYPES } from './eq'
import { stripProcs } from '../audio/params'
import { biquadMag } from '@audiovibe/cl5/dsp/eqDsp'

const boosted = (type: string, gain = 9) => produce(createDm7State(), (d) => {
  d.channels[0].eq.type = type
  d.channels[0].eq.bands[1].gain = gain
}).channels[0]

describe('DM7 EQ TYPE', () => {
  it('a new console is PRECISE; an old save without a type opens as PRECISE; the button steps through all four', () => {
    expect(createDm7State().channels[0].eq.type).toBe('PRECISE')
    const old = JSON.parse(JSON.stringify(createDm7State()))
    delete old.channels[0].eq.type
    expect(eqTypeOf(parseDm7State(old).channels[0])).toBe('PRECISE')
    expect(EQ_TYPES.map((t) => nextEqType(t))).toEqual(['AGGRESSIVE', 'SMOOTH', 'LEGACY', 'PRECISE'])
  })

  it('every type peaks at the set gain and frequency; AGGRESSIVE is narrower and SMOOTH wider an octave away', () => {
    const at = (type: string, f: number) => eqCurve(boosted(type), [f])[0]
    for (const t of EQ_TYPES) expect(at(t, 355)).toBeCloseTo(9, 0)
    const octave = 710
    expect(at('AGGRESSIVE', octave)).toBeLessThan(at('LEGACY', octave) - 1)
    expect(at('SMOOTH', octave)).toBeGreaterThan(at('LEGACY', octave) + 1)
  })

  it('PRECISE hits each set gain when bands overlap; LEGACY lets them add up', () => {
    const two = (type: string) => produce(createDm7State(), (d) => {
      d.channels[0].eq.type = type
      d.channels[0].eq.bands[1] = { freq: 500, gain: 6, q: 0.7, bypass: false }
      d.channels[0].eq.bands[2] = { freq: 1000, gain: 6, q: 0.7, bypass: false }
    }).channels[0]
    const [p5, p1] = eqCurve(two('PRECISE'), [500, 1000])
    expect(p5).toBeCloseTo(6, 0)
    expect(p1).toBeCloseTo(6, 0)
    expect(eqCurve(two('LEGACY'), [500])[0]).toBeGreaterThan(7)
  })

  it('heard: the worklet gets the filters of the chosen type (the graph and the sound agree)', () => {
    const fs = 48000
    for (const t of EQ_TYPES) {
      const s = produce(createDm7State(), (d) => { d.channels[0].eq.type = t; d.channels[0].eq.bands[1].gain = 9 })
      const p = stripProcs(s, fs)[0]
      const heard = 20 * Math.log10(p.eq.bands.reduce((m, q) => m * biquadMag(q, 710, fs), p.eq.gain))
      expect(heard).toBeCloseTo(eqCurve(s.channels[0], [710], fs)[0], 3)
    }
  })
})

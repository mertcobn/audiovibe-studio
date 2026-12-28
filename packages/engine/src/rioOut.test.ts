import { describe, expect, it } from 'vitest'
import { offStage, phonesGain, STAGE_MAX, stageFor, stageRows } from './rioOut'
import type { Listener } from './listen'

const H = Math.SQRT1_2

describe('the Rio output stage (Rio3224-D3 RM p.27)', () => {
  it('takes every listened Rio OUT jack once, with its place, settings and the rest left to the mixer', () => {
    const l: Listener[] = [
      { place: 'L', sub: false, inputs: ['Y1.OUT1'] },
      { place: 'R', sub: false, inputs: ['Y1.OUT1'] },
      { place: 'C', sub: true, inputs: ['Y2.OUT3'] },
      { place: 'ST', sub: false, inputs: ['OMNIOUT1', 'Y1.OUT4'] },
    ]
    const list = stageFor(l, { 'Y1.OUT1': { trim: -0.5, delayMs: 12 } })
    expect(list.map((j) => j.jack)).toEqual(['Y1.OUT1', 'Y2.OUT3', 'Y1.OUT4'])
    expect(list[0]).toMatchObject({ trim: -0.5, delayMs: 12, to: [1, 1, 0, 0] })
    expect(list[1].to.map((x) => +x.toFixed(4))).toEqual([0, 0, +H.toFixed(4), +H.toFixed(4)])
    expect(list[2]).toMatchObject({ trim: 1, delayMs: 0, to: [0, 1, 0, 0] })
    expect(offStage(l, list)[3].inputs).toEqual(['OMNIOUT1', null])
    expect(offStage(l, list)[0].inputs).toEqual([null])
  })

  it('a PHONES OUTPUT source rides the stage without reaching the speakers', () => {
    const list = stageFor([], {}, [['Y1.OUT2', [1, 1]]])
    expect(list).toEqual([{ jack: 'Y1.OUT2', trim: 1, delayMs: 0, to: [0, 0, 0, 0], phones: [1, 1] }])
  })

  it('gives the mixer one row per stage channel, zero where none', () => {
    const rows = stageRows({ 'Y1.OUT2': [0, 1, 0] }, 3, stageFor([{ place: 'L', sub: false, inputs: ['Y1.OUT2'] }], {}))
    expect(rows).toHaveLength(STAGE_MAX)
    expect(rows[0]).toEqual([0, 1, 0])
    expect(rows[1]).toEqual([0, 0, 0])
  })

  it('PHONES level: 0 is off, 10 is unity', () => {
    expect(phonesGain(0)).toBe(0)
    expect(phonesGain(10)).toBe(1)
    expect(phonesGain(5)).toBeCloseTo(10 ** -1)
  })
})

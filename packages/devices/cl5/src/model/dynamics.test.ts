import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import {
  canPasteDyn, createDynamics, defaultDyn, dynParams, dynResponse, dynTypes, formatDynParam, formatTime,
  keyInBlock, RATIOS, setDynType, turnDynParam,
} from './dynamics'

const c = createInitialConsole()

describe('dynamics (RM p61-64, p299)', () => {
  it('Initial Data: inputs GATE + COMPRESSOR, outputs COMPRESSOR, all off', () => {
    expect(c.channels.CH1.dynamics.map((d) => d.type)).toEqual(['GATE', 'COMPRESSOR'])
    expect(c.channels.MIX1.dynamics[0].type).toBe('COMPRESSOR')
    expect(c.channels.CH1.dynamics.every((d) => !d.on)).toBe(true)
  })

  it('GATE values of the RM p62 screenshot', () => {
    const g = c.channels.CH1.dynamics[0]
    expect(dynParams('GATE').map((p) => formatDynParam(g, p))).toEqual(['-26', '-56', '0', '2.33m', '304m'])
  })

  it('COMPRESSOR, COMPANDER and DE-ESSER values of the RM p62 screenshots', () => {
    const comp = createDynamics('COMPRESSOR')
    expect(dynParams('COMPRESSOR').map((p) => formatDynParam(comp, p))).toEqual(['-8', '2.5:1', '30', '229m', '0.0', '2'])
    const cmp = createDynamics('COMPANDER-H')
    expect(dynParams('COMPANDER-H').map((p) => formatDynParam(cmp, p))).toEqual(['-10', '3.5:1', '1', '229m', '0.0', '6'])
    const de = createDynamics('DE-ESSER')
    expect(dynParams('DE-ESSER').map((p) => formatDynParam(de, p))).toEqual(['-8', '2.000k', 'HPF', '1.6'])
  })

  it('available types per processor (RM p62)', () => {
    expect(dynTypes('CH1', 0)).toEqual(['GATE', 'DUCKING', 'COMPRESSOR', 'EXPANDER'])
    expect(dynTypes('CH1', 1)).toEqual(['COMPRESSOR', 'COMPANDER-H', 'COMPANDER-S', 'DE-ESSER'])
    expect(dynTypes('MIX1', 0)).toEqual(['COMPRESSOR', 'EXPANDER', 'COMPANDER-H', 'COMPANDER-S'])
  })

  it('changing the type loads its values and keeps ON and KEY IN', () => {
    const d = produce(createDynamics('GATE'), (x) => {
      x.on = true
      x.keyIn = 'CH3'
      setDynType(x, 'COMPRESSOR')
    })
    expect(d).toMatchObject({ type: 'COMPRESSOR', on: true, keyIn: 'CH3', threshold: -8 })
  })

  it('threshold limits: GATE -72 dB, others -54 dB, 0 dB at the top', () => {
    const g = produce(createDynamics('GATE'), (x) => turnDynParam(x, 'threshold', -100, false, true, 0))
    expect(g.threshold).toBe(-72)
    const k = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'threshold', -100, false, true, 1))
    expect(k.threshold).toBe(-54)
    const top = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'threshold', 100, false, true, 1))
    expect(top.threshold).toBe(0)
  })

  it('ratio steps up to ∞:1, COMPANDER stops at 20:1', () => {
    const k = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'ratio', 100, false, true, 1))
    expect(RATIOS[k.ratio]).toBe(Infinity)
    expect(formatDynParam(k, 'ratio')).toBe('∞:1')
    const cmp = produce(createDynamics('COMPANDER-S'), (x) => turnDynParam(x, 'ratio', 100, false, true, 1))
    expect(RATIOS[cmp.ratio]).toBe(20)
  })

  it('gate range reaches -∞, ducking stops at -70 dB', () => {
    const g = produce(createDynamics('GATE'), (x) => turnDynParam(x, 'range', -100, false, true, 0))
    expect(g.range).toBe(-Infinity)
    expect(formatDynParam(g, 'range')).toBe('-∞')
    const back = produce(g, (x) => turnDynParam(x, 'range', 1, false, true, 0))
    expect(back.range).toBe(-72)
    const du = produce(createDynamics('DUCKING'), (x) => turnDynParam(x, 'range', -100, false, true, 0))
    expect(du.range).toBe(-70)
  })

  it('time knobs stay inside the RM p299 ranges (48 kHz)', () => {
    const lo = produce(createDynamics('GATE'), (x) => {
      turnDynParam(x, 'hold', -10000, false, true, 0)
      turnDynParam(x, 'decay', -10000, false, true, 0)
      turnDynParam(x, 'attack', 1000, false, true, 0)
    })
    expect(lo.hold).toBeCloseTo(0.02)
    expect(lo.decay).toBeCloseTo(5)
    expect(lo.attack).toBe(120)
    const hi = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'release', 10000, false, true, 1))
    expect(hi.release).toBeCloseTo(42300)
    expect(formatTime(42300)).toBe('42.3')
  })

  it('output gain: input Dynamics 1 from 0 dB, the others from -18 dB', () => {
    const d1 = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'outGain', -100, false, true, 0))
    expect(d1.outGain).toBe(0)
    const d2 = produce(createDynamics('COMPRESSOR'), (x) => turnDynParam(x, 'outGain', -100, false, true, 1))
    expect(d2.outGain).toBe(-18)
  })

  it('response graph: gate drops below threshold, compressor bends above it', () => {
    const g = createDynamics('GATE')
    expect(dynResponse(g, -10)).toBe(-10)
    expect(dynResponse(g, -40)).toBe(-96)
    const k = { ...createDynamics('COMPRESSOR'), knee: 0, ratio: RATIOS.indexOf(4) }
    expect(dynResponse(k, -8)).toBe(-8)
    expect(dynResponse(k, 0)).toBe(-6)
    expect(dynResponse(k, -30)).toBe(-30)
  })

  it('KEY IN SOURCE offers the block of eight channels (RM p63)', () => {
    expect(keyInBlock('CH1')).toEqual(['CH1', 'CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'CH7', 'CH8'])
    expect(keyInBlock('CH12')[0]).toBe('CH9')
    expect(keyInBlock('STIN1R')).toEqual(['STIN1L', 'STIN1R', 'STIN2L', 'STIN2R', 'STIN3L', 'STIN3R', 'STIN4L', 'STIN4R'])
  })

  it('COPY/PASTE between processors of the same type only (OM p26)', () => {
    const gate = createDynamics('GATE')
    expect(canPasteDyn(gate, createDynamics('GATE'))).toBe(true)
    expect(canPasteDyn(gate, createDynamics('COMPRESSOR'))).toBe(false)
    expect(canPasteDyn(null, gate)).toBe(false)
  })

  it('DEFAULT returns one processor to its initial values', () => {
    const d = produce(c, (x) => {
      setDynType(x.channels.CH1.dynamics[0], 'EXPANDER')
      x.channels.CH1.dynamics[1].on = true
      defaultDyn(x.channels.CH1, 'CH1', 0)
    })
    expect(d.channels.CH1.dynamics[0]).toEqual(c.channels.CH1.dynamics[0])
    expect(d.channels.CH1.dynamics[1].on).toBe(true)
  })
})

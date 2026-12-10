import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import { applyLineCheck } from './lineCheck'
import { busFeeds } from './signalPath'
import { consoleFeeds } from './rackPath'
import { dbToStep } from './fader'
import { inputChannelLevel } from './meter'
import { oscPortRows, oscSide } from './oscillator'
import { rowWidth } from './consoleSources'
import type { OscillatorState } from './monitor'

const start = produce(createInitialConsole(), applyLineCheck)
const N = 32 // Rio3224-D inputs
const L = N // ODD(L) column
const R = N + 1 // EVEN(R) column
const H = Math.SQRT1_2 // -3 dB: center of the pan law
const feeds = (c: ConsoleState) => busFeeds(c, 1, N)
const osc = (fn: (o: OscillatorState) => void) => produce(start, (x) => fn(x.monitor.oscillator))

describe('oscillator (RM p114-118, OM p63)', () => {
  it('every signal row carries the device inputs and then the console sources', () => {
    const f = feeds(start)
    // + OSC L, OSC R, TB IN, 16 reverb returns, 64 rack unit outputs, then PRE EQ and POST EQ of 88 input channels and 35 buses
    expect(rowWidth(N)).toBe(115 + 2 * (88 + 35))
    expect(f.STL).toHaveLength(rowWidth(N))
    expect(consoleFeeds(start, 1, N).MIX1).toHaveLength(rowWidth(N))
  })

  it('OUTPUT off: an assigned channel keeps its own input, nothing comes from the oscillator', () => {
    const f = feeds(osc((o) => void (o.assign = ['CH5', 'STL'])))
    expect(f.STL[4]).toBeCloseTo(H)
    expect(f.STL[L]).toBe(0)
  })

  it('OUTPUT on: the oscillator replaces the input of CH5 at its LEVEL (RM p118)', () => {
    const f = feeds(
      osc((o) => {
        o.assign = ['CH5']
        o.level = -20
        o.output = true
      }),
    )
    expect(f.STL[4]).toBe(0) // Rio input 5 no longer reaches the bus through CH5
    expect(f.STL[L]).toBeCloseTo(H * 0.1)
    expect(f.STR[L]).toBeCloseTo(H * 0.1)
    expect(f.STL[R]).toBe(0)
  })

  it('it enters before the digital gain, the fader and [ON] (OM p63: switch before PRE D.GAIN)', () => {
    const on = osc((o) => {
      o.assign = ['CH5']
      o.level = 0
      o.output = true
    })
    const quieter = produce(on, (x) => {
      x.channels.CH5.fader = dbToStep(-10)
      x.channels.CH5.digitalGain = -10
    })
    expect(feeds(quieter).STL[L]).toBeCloseTo(H * 0.1, 4)
    expect(feeds(produce(on, (x) => void (x.channels.CH5.on = false))).STL[L]).toBe(0)
  })

  it('an unpatched channel still receives it', () => {
    const c = produce(start, (x) => {
      x.patch.input.CH40 = null
      x.channels.CH40.fader = dbToStep(0)
      x.monitor.oscillator.assign = ['CH40']
      x.monitor.oscillator.level = 0
      x.monitor.oscillator.output = true
    })
    expect(feeds(c).STL[L]).toBeCloseTo(H)
  })

  it('a bus: added onto the bus, then through the output channel (MIX 1 → STEREO with TO ST)', () => {
    const c = osc((o) => {
      o.assign = ['MIX1']
      o.level = -20
      o.output = true
    })
    const f = feeds(c)
    expect(f.MIX1[L]).toBeCloseTo(0.1)
    expect(f.MIX1[4]).toBe(0) // the bus's own sends are unchanged
    expect(f.STL[L]).toBe(0) // MIX TO ST is off in Scene 000 (RM p51)
    expect(f.STL[4]).toBeCloseTo(H) // CH5 still plays on STEREO
  })

  it('STEREO L and MONO buses', () => {
    const f = feeds(
      osc((o) => {
        o.assign = ['STL', 'MONO']
        o.level = 0
        o.output = true
      }),
    )
    expect(f.STL[L]).toBeCloseTo(1)
    expect(f.STR[L]).toBe(0)
    expect(f.MONO[L]).toBeCloseTo(1)
  })

  it('SINE WAVE 2CH: ODD(L) to odd channels and buses and the L sides, EVEN(R) to the others (RM p118)', () => {
    const c = osc((o) => {
      o.mode = 'SINE WAVE 2CH'
      o.assign = ['MIX1', 'MIX2', 'STL', 'STR']
      o.level = 0
      o.levelR = -20
      o.output = true
    })
    const f = feeds(c)
    expect([f.MIX1[L], f.MIX1[R]]).toEqual([1, 0])
    expect(f.MIX2[L]).toBe(0)
    expect(f.MIX2[R]).toBeCloseTo(0.1)
    expect(f.STL[L]).toBeCloseTo(1)
    expect(f.STR[R]).toBeCloseTo(0.1)
    expect(['CH1', 'CH2', 'STIN1L', 'STIN1R', 'MTRX3', 'MTRX4', 'MONO'].map((id) => oscSide(c, id))).toEqual([0, 1, 0, 1, 0, 1, 0])
  })

  it('other modes use one signal: every destination gets ODD(L), EVEN(R) stays silent', () => {
    const c = osc((o) => {
      o.mode = 'PINK NOISE'
      o.assign = ['MIX2', 'STR']
      o.level = 0
      o.output = true
    })
    const f = feeds(c)
    expect(f.MIX2[L]).toBeCloseTo(1)
    expect(f.STR[L]).toBeCloseTo(1)
    expect(f.STR[R]).toBe(0)
    expect(oscPortRows(c, N).map((r) => [r[L], r[R]])).toEqual([
      [1, 0],
      [0, 0],
    ])
  })

  it('input meters: the assigned channel shows the oscillator level, after the digital gain at POST D.GAIN', () => {
    const c = produce(
      osc((o) => {
        o.assign = ['CH5']
        o.output = true
      }),
      (x) => void (x.channels.CH5.digitalGain = 6),
    )
    const levels = { 1: Array<number>(N).fill(-30) }
    const ports = { 'OSC L': -20, 'OSC R': -Infinity }
    expect(inputChannelLevel(c, 'CH5', levels, 'PRE D.GAIN', ports)).toBe(-20)
    expect(inputChannelLevel(c, 'CH5', levels, 'POST D.GAIN', ports)).toBe(-14)
    expect(inputChannelLevel(c, 'CH6', levels, 'PRE D.GAIN', ports)).toBe(-30)
    const off = produce(c, (x) => void (x.monitor.oscillator.output = false))
    expect(inputChannelLevel(off, 'CH5', levels, 'PRE D.GAIN', ports)).toBe(-30)
  })
})

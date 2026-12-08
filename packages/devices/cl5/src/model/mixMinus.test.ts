import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyMixMinus, canMixMinus } from './mixMinus'
import { dbToStep } from './fader'
import { MIX_COUNT } from './ids'

describe('MIX MINUS (RM p84-85)', () => {
  it('removed channels go to -∞, all other inputs to 0 dB, sends on and POST', () => {
    let c = produce(createInitialConsole(), (d) => {
      d.channels.CH2.sends[1] = { on: false, level: dbToStep(-20), pre: true, pan: 0 }
    })
    c = produce(c, (d) => applyMixMinus(d, ['CH1', 'STIN3'], 1)) // MIX2
    expect(c.channels.CH1.sends[1]).toMatchObject({ level: dbToStep(-Infinity), on: true, pre: false })
    expect(c.channels.CH2.sends[1]).toMatchObject({ level: dbToStep(0), on: true, pre: false })
    expect(c.channels.CH72.sends[1].level).toBe(dbToStep(0))
    // ST IN: both sides
    expect(c.channels.STIN3L.sends[1].level).toBe(dbToStep(-Infinity))
    expect(c.channels.STIN3R.sends[1].level).toBe(dbToStep(-Infinity))
    expect(c.channels.STIN4L.sends[1].level).toBe(dbToStep(0))
    // Other buses untouched
    expect(c.channels.CH2.sends[0].level).toBe(dbToStep(-Infinity))
  })

  it('works on a MATRIX bus and leaves output channel sends alone', () => {
    const c = produce(createInitialConsole(), (d) => applyMixMinus(d, ['CH5'], MIX_COUNT)) // MATRIX1
    expect(c.channels.CH5.sends[MIX_COUNT].level).toBe(dbToStep(-Infinity))
    expect(c.channels.CH6.sends[MIX_COUNT].level).toBe(dbToStep(0))
    expect(c.channels.MIX1.sends[0].level).toBe(dbToStep(-Infinity))
  })

  it('a FIXED bus cannot be the destination (RM p84 step 4)', () => {
    let c = produce(createInitialConsole(), (d) => void (d.buses.mix[0].type = 'FIXED'))
    expect(canMixMinus(c, 0)).toBe(false)
    c = produce(c, (d) => applyMixMinus(d, ['CH1'], 0))
    expect(c.channels.CH2.sends[0].level).toBe(dbToStep(-Infinity))
  })

  it('a STEREO bus pair gets the same settings on both sides', () => {
    let c = produce(createInitialConsole(), (d) => void (d.buses.mix[1].stereo = true))
    c = produce(c, (d) => applyMixMinus(d, ['CH1'], 2)) // MIX3, paired with MIX4
    expect(c.channels.CH2.sends[3].level).toBe(dbToStep(0))
    expect(c.channels.CH1.sends[3].level).toBe(dbToStep(-Infinity))
  })
})

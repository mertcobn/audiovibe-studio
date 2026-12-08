import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { barMeterPos, createMeterSettings, inputChannelLevel, inputNodeLevel, nodeLevel, outputChannelLevel, RTA_BANDS } from './meter'
import { pressDanteInput } from './dante'

const levels = { 1: [-10, -20, -30] } // Rio inputs 1-3 carry signal

describe('input channel meters follow the patch', () => {
  const c = createInitialConsole()

  it('factory patch: CH n hears Rio input n through DANTE n', () => {
    expect(inputChannelLevel(c, 'CH1', levels, 'PRE FADER')).toBe(-10)
    expect(inputChannelLevel(c, 'CH3', levels, 'PRE FADER')).toBe(-30)
  })

  it('inputs without a source, OMNI channels and ST IN show no signal', () => {
    expect(inputChannelLevel(c, 'CH4', levels, 'PRE FADER')).toBe(-Infinity)
    expect(inputChannelLevel(c, 'CH65', levels, 'PRE FADER')).toBe(-Infinity)
    expect(inputChannelLevel(c, 'STIN1L', levels, 'PRE FADER')).toBe(-Infinity)
    expect(inputChannelLevel(c, 'MIX1', levels, 'PRE FADER')).toBe(-Infinity)
  })

  it('repatching CH1 to DANTE 3 shows Rio input 3 (plan §9 step 3)', () => {
    const d = produce(c, (x) => void (x.patch.input.CH1 = 'DANTE3'))
    expect(inputChannelLevel(d, 'CH1', levels, 'PRE FADER')).toBe(-30)
  })

  it('an unpatched channel is silent', () => {
    const d = produce(c, (x) => void (x.patch.input.CH1 = null))
    expect(inputChannelLevel(d, 'CH1', levels, 'PRE FADER')).toBe(-Infinity)
  })

  it('a cleared DANTE INPUT PATCH silences the channel', () => {
    const d = produce(c, (x) => pressDanteInput(x.dante, 1, { device: 1, ch: 1 }))
    expect(inputChannelLevel(d, 'CH1', levels, 'PRE FADER')).toBe(-Infinity)
  })

  it('digital gain counts after PRE D.GAIN; ON counts only at POST ON', () => {
    const d = produce(c, (x) => {
      x.channels.CH1.digitalGain = 6
      x.channels.CH1.on = false
    })
    expect(inputChannelLevel(d, 'CH1', levels, 'PRE D.GAIN')).toBe(-10)
    expect(inputChannelLevel(d, 'CH1', levels, 'PRE FADER')).toBe(-4)
    expect(inputChannelLevel(d, 'CH1', levels, 'POST ON')).toBe(-Infinity)
  })
})

describe('METER screen settings (RM p119-121)', () => {
  it('initial metering points from the screenshots: PRE D.GAIN in, POST ON out; SHOW SEND LEVEL on', () => {
    const m = createMeterSettings()
    expect(m).toMatchObject({ inputPoint: 'PRE D.GAIN', outputPoint: 'POST ON', peakHold: false, showSendLevel: true })
  })

  it('61 RTA bands of 1/6 octave from 20 Hz to 20 kHz', () => {
    expect(RTA_BANDS.length).toBe(61)
    expect(RTA_BANDS[0]).toBe(20)
    expect(RTA_BANDS[60]).toBeCloseTo(20480, -2)
  })
})

describe('output meters', () => {
  it('reads the measured level of an output channel at the selected point (RM p120)', () => {
    const levels = { STL: [-10, -11, -12] }
    expect(outputChannelLevel('STL', levels, 'PRE EQ')).toBe(-10)
    expect(outputChannelLevel('STL', levels, 'PRE FADER')).toBe(-11)
    expect(outputChannelLevel('STL', levels, 'POST ON')).toBe(-12)
    expect(outputChannelLevel('MIX1', levels, 'POST ON')).toBe(-Infinity)
  })

  it('bar meter scale: OVER at the top, -60 at the bottom, evenly spaced points', () => {
    expect(barMeterPos(0)).toBe(1)
    expect(barMeterPos(3)).toBe(1)
    expect(barMeterPos(-60)).toBe(0)
    expect(barMeterPos(-Infinity)).toBe(0)
    expect(barMeterPos(-18)).toBeCloseTo(5 / 11) // -18 is the 7th of 12 points
    expect(barMeterPos(-21)).toBeCloseTo(4.5 / 11) // halfway between -18 and -24
  })
})

describe('meters after the HPF and EQ read the mixer nodes (nodeGraph.ts)', () => {
  const c = produce(createInitialConsole(), (x) => {
    x.channels.CH1.digitalGain = 6
    x.channels.CH1.on = true
  })
  // CH1 node: PRE EQ −10, POST EQ −22 (an EQ cut of 12 dB); node index 0
  const nodes = [-10, -22]

  it('PRE FADER and POST ON read the node after the EQ, plus the digital gain; earlier points the source', () => {
    expect(nodeLevel(nodes, 'CH1', 'POST EQ')).toBe(-22)
    expect(nodeLevel([], 'CH1', 'POST EQ')).toBeUndefined()
    expect(inputChannelLevel(c, 'CH1', levels, 'PRE FADER', {}, nodes)).toBe(-16)
    expect(inputChannelLevel(c, 'CH1', levels, 'POST ON', {}, nodes)).toBe(-16)
    expect(inputChannelLevel(c, 'CH1', levels, 'POST D.GAIN', {}, nodes)).toBe(-4)
    expect(inputChannelLevel(c, 'CH1', levels, 'PRE D.GAIN', {}, nodes)).toBe(-10)
    // no measurement yet: the source (EQ flat)
    expect(inputChannelLevel(c, 'CH1', levels, 'PRE FADER')).toBe(-4)
  })

  it('EQ window IN/OUT: the node before and after the EQ; an insert at PRE EQ that does not pass silences OUT', () => {
    expect(inputNodeLevel(c, 'CH1', 'PRE EQ', levels, {}, nodes)).toBe(-4)
    expect(inputNodeLevel(c, 'CH1', 'POST EQ', levels, {}, nodes)).toBe(-16)
    const ins = produce(c, (x) => void (x.channels.CH1.insertOn = true))
    expect(inputNodeLevel(ins, 'CH1', 'PRE EQ', levels, {}, nodes)).toBe(-4)
    expect(inputNodeLevel(ins, 'CH1', 'POST EQ', levels, {}, nodes)).toBe(-Infinity)
    expect(inputNodeLevel(c, 'MIX1', 'POST EQ', levels, {}, nodes)).toBe(-Infinity)
  })
})

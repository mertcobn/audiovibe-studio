import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { assignList, selectedChAssignLamp, setAssignList, setBySelLamp, toggleSelectedChAssign } from './heldKeys'

const c = createInitialConsole()

describe('SELECTED CH ASSIGN keys (RM p200-202)', () => {
  it('MONITOR: [SEL] of a MIX or MATRIX channel toggles its DEFINE assignment; others take no part', () => {
    const x = produce(c, (d) => {
      toggleSelectedChAssign(d, 'MONITOR', ['MIX3'])
      toggleSelectedChAssign(d, 'MONITOR', ['MTRX2'])
      toggleSelectedChAssign(d, 'MONITOR', ['CH1'])
    })
    expect(x.monitor.monitor.define).toEqual(['MIX3', 'MTRX2'])
    expect(selectedChAssignLamp(x, 'MONITOR', ['MIX3'])).toBe(true)
    expect(selectedChAssignLamp(x, 'MONITOR', ['MIX4'])).toBe(false)
    expect(selectedChAssignLamp(x, 'MONITOR', ['CH1'])).toBeUndefined()
    const y = produce(x, (d) => void toggleSelectedChAssign(d, 'MONITOR', ['MIX3']))
    expect(y.monitor.monitor.define).toEqual(['MTRX2'])
  })

  it('OSCILLATOR: any channel; a stereo strip toggles both sides', () => {
    const x = produce(c, (d) => {
      toggleSelectedChAssign(d, 'OSCILLATOR', ['CH5'])
      toggleSelectedChAssign(d, 'OSCILLATOR', ['STL', 'STR'])
    })
    expect(x.monitor.oscillator.assign).toEqual(['CH5', 'STL', 'STR'])
    const y = produce(x, (d) => void toggleSelectedChAssign(d, 'OSCILLATOR', ['STL', 'STR']))
    expect(y.monitor.oscillator.assign).toEqual(['CH5'])
  })

  it('TALKBACK: output channels only', () => {
    const x = produce(c, (d) => {
      toggleSelectedChAssign(d, 'TALKBACK', ['MIX1'])
      toggleSelectedChAssign(d, 'TALKBACK', ['CH1'])
    })
    expect(x.monitor.talkback.assign).toEqual(['MIX1'])
  })

  it('the stored setting goes back with setAssignList (pressing the key again)', () => {
    const x = produce(c, (d) => void setAssignList(d, 'TALKBACK', ['MIX2', 'STL']))
    expect(assignList(x, 'TALKBACK')).toEqual(['MIX2', 'STL'])
  })
})

describe('SET BY SEL [SEL] LEDs (RM p202)', () => {
  it('show the parameter of the channel', () => {
    const x = produce(c, (d) => void (d.channels.CH2.phase = true))
    expect(setBySelLamp(x, 'Ø', ['CH2'])).toBe(true)
    expect(setBySelLamp(x, 'Ø', ['CH3'])).toBe(false)
    expect(setBySelLamp(x, 'TO STEREO', ['CH3'])).toBe(true)
    expect(setBySelLamp(x, '+48V', ['CH1'])).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { mountRack, pressRackOutput } from './rack'
import {
  automixChannelName,
  automixCount,
  automixPort,
  createAutomix,
  effectiveMode,
  pressPreset,
  setMode,
  stepGroup,
  stepMeter,
  stepPreset,
  toggleOverride,
  turnWeight,
} from './automix'

describe('Automixer (RM p135-137, p275)', () => {
  it('16ch module has 16 channels, 8ch module 8, none otherwise', () => {
    const c = createInitialConsole()
    expect(automixCount(c)).toBe(0)
    expect(automixCount(produce(c, (x) => mountRack(x, 'geq', 1, '16chAutomixer')))).toBe(16)
    expect(automixCount(produce(c, (x) => mountRack(x, 'geq', 1, '8chAutomixer')))).toBe(8)
  })

  it('override: in its group, override-on channels go to man, the others to mute; off returns (RM p136 5)', () => {
    const s = createAutomix()
    s.ch[0].override = true
    setMode(s, 1, 'man')
    stepGroup(s, 2) // channel 3 in group b
    toggleOverride(s, 'a')
    expect(effectiveMode(s, 0)).toBe('man')
    expect(effectiveMode(s, 1)).toBe('mute')
    expect(effectiveMode(s, 2)).toBe('auto')
    toggleOverride(s, 'a')
    expect(effectiveMode(s, 1)).toBe('man')
    expect(effectiveMode(s, 0)).toBe('auto')
  })

  it('PRESET switches the group to the preset modes (RM p137 8, 1)', () => {
    const s = createAutomix()
    stepPreset(s, 0) // programs the preset (auto)
    expect(s.ch[0].presetSet).toBe(true)
    stepPreset(s, 0)
    stepPreset(s, 0) // auto → mute → man
    expect(s.ch[0].preset).toBe('man')
    stepGroup(s, 1) // b
    s.ch[1].preset = 'mute'
    pressPreset(s, 'a')
    expect(s.ch[0].mode).toBe('man')
    expect(s.ch[1].mode).toBe('auto')
  })

  it('weight -100 to 15 (RM p275); meters gain → input → output', () => {
    const s = createAutomix()
    turnWeight(s, 0, 50, false)
    expect(s.ch[0].weight).toBe(15)
    turnWeight(s, 0, -3, true)
    expect(s.ch[0].weight).toBe(14.7)
    turnWeight(s, 0, -500, false)
    expect(s.ch[0].weight).toBe(-100)
    stepMeter(s)
    expect(s.meter).toBe('input')
    stepMeter(s)
    stepMeter(s)
    expect(s.meter).toBe('gain')
  })

  it('channels run L/R through the racks it covers; the channel field names the inserted channel (RM p137 6)', () => {
    expect(automixPort(0, true)).toBe('GEQIN1L')
    expect(automixPort(15, false)).toBe('GEQ8R')
    const c = produce(createInitialConsole(), (x) => {
      mountRack(x, 'geq', 1, '16chAutomixer')
      pressRackOutput(x, 'GEQ1R', 'INS1:CH5')
    })
    expect(automixChannelName(c, 1)).toBe(c.channels.CH5.name)
    expect(automixChannelName(c, 0)).toBe('----')
  })

  it('mounting rack 1 again starts fresh settings', () => {
    const c = produce(createInitialConsole(), (x) => {
      mountRack(x, 'geq', 1, '16chAutomixer')
      x.racks.automix.ch[0].weight = 5
      mountRack(x, 'geq', 1, '8chAutomixer')
    })
    expect(c.racks.automix.ch[0].weight).toBe(0)
  })
})

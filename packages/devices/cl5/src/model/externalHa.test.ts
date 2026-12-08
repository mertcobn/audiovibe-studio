import { describe, expect, it } from 'vitest'
import { createExternalHa, exHaChannels, exHaRackCount, setExHaPort, turnExFreq, turnExGain, EXHA_GAIN_MAX } from './externalHa'

describe('EXTERNAL HA (RM p160-164)', () => {
  it('SB168-ES: 3 racks of 16; AD8HR: 6 racks of 8', () => {
    expect([exHaRackCount('SB168-ES'), exHaChannels('SB168-ES')]).toEqual([3, 16])
    expect([exHaRackCount('AD8HR'), exHaChannels('AD8HR')]).toEqual([6, 8])
  })
  it('a slot feeds one rack', () => {
    const x = createExternalHa()
    setExHaPort(x, 1, 1)
    expect(x.ports.slice(0, 3)).toEqual([null, 1, 3])
    setExHaPort(x, 1, null)
    expect(x.ports[1]).toBeNull()
  })
  it('knob ranges', () => {
    expect(turnExGain(EXHA_GAIN_MAX, 5)).toBe(EXHA_GAIN_MAX)
    expect(turnExFreq(80, 1)).toBeGreaterThan(80)
    expect(turnExFreq(20, -3)).toBe(20)
  })
})

import { createInitialConsole } from './console'
import { recallScene, storeScenes } from './scene'

describe('EXTERNAL HA is scene data (RM p164 NOTE)', () => {
  it('store and recall bring the external HA back', () => {
    const c = createInitialConsole()
    c.exHa.racks[0][0].gain = 30
    storeScenes(c, c.scenes, [1], 'A', '', new Date())
    c.exHa.racks[0][0].gain = 10
    recallScene(c, c.scenes, 1)
    expect(c.exHa.racks[0][0].gain).toBe(30)
  })
})

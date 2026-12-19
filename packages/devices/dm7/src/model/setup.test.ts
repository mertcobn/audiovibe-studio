import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { mixGains } from './gains'
import { createDm7State, parseDm7State } from './state'

describe('SETUP and I/O DEVICE settings', () => {
  it('BUS SETUP FIXED: a channel sends to that MIX at nominal level, whatever its send level', () => {
    const s = produce(createDm7State(), (d) => { d.channels[0].fader = 0; d.channels[0].sends[3].level = -138 })
    expect(mixGains(s).strips[0].sends[3]).toBe(0)
    const f = produce(s, (d) => { d.setup.fixed[3] = true })
    expect(mixGains(f).strips[0].sends[3]).toBe(1)
  })
  it('settings survive save and load', () => {
    const s = produce(createDm7State(), (d) => { d.setup.brightness = 2; d.setup.clock = 'DANTE'; d.dante.consoleId = 3 })
    const back = parseDm7State(JSON.parse(JSON.stringify(s)))
    expect(back.setup).toMatchObject({ brightness: 2, clock: 'DANTE' })
    expect(back.dante.consoleId).toBe(3)
  })
})

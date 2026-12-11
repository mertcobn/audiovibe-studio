import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createX32State } from './state'
import { readScn, writeScn } from './scn'

describe('X32 scene file (.scn)', () => {
  it('writes X32 lines and reads them back', () => {
    const s = produce(createX32State(), (d) => {
      d.strips[0].name = 'Kick In'
      d.strips[0].color = 'RD'
      d.strips[0].gain = 32.5
      d.strips[0].phantom = true
      d.strips[0].fader = -4.5
      d.strips[0].pan = -30
      d.strips[0].source = 'IN5'
      d.strips[0].gate.on = true
      d.strips[0].eq.bands[2] = { type: 'PEQ', freq: 2500, gain: -3.5, q: 1.4 }
      d.strips[0].dyn.on = true
      d.strips[0].dyn.ratio = 6
      d.strips[0].sends[3].level = -10
      d.strips[0].dca[2] = true
      d.strips[0].insert = 6
      d.buses[0].fader = -2
      d.buses[0].tap = 'pre'
      d.main.fader = 0
      d.dcas[1].mute = true
      d.fx[0].type = 'ROOM'
      d.fx[0].params = [10, 0.9, 30, 6000, 80, 12000]
      d.routing.out[2] = 'mtx1'
      d.muteGroups[3] = true
    })
    const text = writeScn(s, 'Show')
    expect(text.startsWith('#4.0# "Show"')).toBe(true)
    expect(text).toContain('/ch/01/config "Kick In" 1 RD 5')
    expect(text).toContain('/headamp/000 +32.5 ON')
    expect(text).toContain('/ch/01/mix ON -4.5 ON -30 OFF +0.0')
    expect(text).toContain('/ch/01/eq/3 PEQ 2500.0 -3.50 1.4')
    const r = readScn(text)!
    expect(r.strips[0].name).toBe('Kick In')
    expect(r.strips[0].color).toBe('RD')
    expect(r.strips[0].gain).toBe(32.5)
    expect(r.strips[0].phantom).toBe(true)
    expect(r.strips[0].fader).toBe(-4.5)
    expect(r.strips[0].pan).toBe(-30)
    expect(r.strips[0].source).toBe('IN5')
    expect(r.strips[0].gate.on).toBe(true)
    expect(r.strips[0].eq.bands[2]).toEqual({ type: 'PEQ', freq: 2500, gain: -3.5, q: 1.4 })
    expect(r.strips[0].dyn.ratio).toBe(6)
    expect(r.strips[0].sends[3].level).toBe(-10)
    expect(r.strips[0].dca[2]).toBe(true)
    expect(r.strips[0].insert).toBe(6)
    expect(r.buses[0].fader).toBe(-2)
    expect(r.buses[0].tap).toBe('pre')
    expect(r.main.fader).toBe(0)
    expect(r.dcas[1].mute).toBe(true)
    expect(r.fx[0].type).toBe('ROOM')
    expect(r.fx[0].params[1]).toBeCloseTo(0.9)
    expect(r.routing.out[2]).toBe('mtx1')
    expect(r.muteGroups[3]).toBe(true)
    // the whole mix survives
    expect(writeScn(r, 'Show')).toBe(text)
  })

  it('anything else is not a scene file; broken numbers repair', () => {
    expect(readScn('{"version":1}')).toBeNull()
    const r = readScn('#4.0# "x"\n/ch/01/mix ON banana ON +0 OFF -oo\n/ch/02/eq/1 PEQ x +0 2\n')!
    expect(r.strips[0].fader).toBe(createX32State().strips[0].fader)
    expect(r.strips[1].eq.bands[0].freq).toBe(createX32State().strips[1].eq.bands[0].freq)
  })
})

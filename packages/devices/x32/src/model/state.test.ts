import { describe, expect, it } from 'vitest'
import { createX32State, defaultName, OFF_DB, parseX32State, stripId, stripIndex } from './state'

describe('X32 state', () => {
  it('has 32 channels, 8 aux, 8 FX returns, 16 buses, 6 matrices, 8 DCAs', () => {
    const s = createX32State()
    expect(s.strips).toHaveLength(48)
    expect(s.buses).toHaveLength(16)
    expect(s.matrices).toHaveLength(6)
    expect(s.dcas).toHaveLength(8)
    expect(s.strips[0].fader).toBe(OFF_DB)
  })

  it('keeps what a partial save has and fills the rest', () => {
    const raw = JSON.parse(JSON.stringify(createX32State()))
    raw.strips = [{ name: 'Kick', gain: 30 }]
    const s = parseX32State(raw)
    expect(s.strips[0].name).toBe('Kick')
    expect(s.strips[0].gain).toBe(30)
    expect(s.strips[0].eq.bands).toHaveLength(4)
    expect(s.strips[1]).toEqual(createX32State().strips[1])
  })

  it('clamps numbers into range and drops unknown selections', () => {
    const raw = JSON.parse(JSON.stringify(createX32State()))
    raw.strips[0].gain = 99
    raw.strips[1].fader = -1e9
    raw.ui.selected = 'bus99'
    const s = parseX32State(raw)
    expect(s.strips[0].gain).toBe(60)
    expect(s.strips[1].fader).toBe(OFF_DB)
    expect(s.ui.selected).toBe('ch1')
  })

  it('names strips like the console', () => {
    expect(stripId(0)).toBe('ch1')
    expect(stripId(32)).toBe('aux1')
    expect(stripId(40)).toBe('fx1')
    expect(stripIndex('fx8')).toBe(47)
    expect(stripIndex('ch33')).toBe(-1)
    expect(defaultName('ch5')).toBe('Ch05')
    expect(defaultName('aux7')).toBe('USB1')
    expect(defaultName('fx4')).toBe('FX2R')
  })
})

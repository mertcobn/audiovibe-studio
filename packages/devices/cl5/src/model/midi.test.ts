import { describe, expect, it } from 'vitest'
import { createMidiSetup, pcTxDisabled, portLabel } from './midi'

describe('MIDI SETUP (RM p165-167)', () => {
  it('port labels', () => {
    expect(portLabel({ terminal: 'MIDI', portNo: 1, ch: 1 })).toBe('MIDI')
    expect(portLabel({ terminal: 'SLOT1', portNo: 3, ch: 1 })).toBe('SLOT1-3')
    expect(portLabel({ terminal: 'NONE', portNo: 1, ch: 1 })).toBe('----')
  })
  it('OMNI disables Single mode transmission', () => {
    const m = createMidiSetup()
    expect(pcTxDisabled(m)).toBe(false)
    m.omni = true
    expect(pcTxDisabled(m)).toBe(true)
    m.pcMode = 'MULTI'
    expect(pcTxDisabled(m)).toBe(false)
  })
})

import { ccEvent, pcEvent, pcRowCount, resetList, setCc, setPc } from './midi'
import { CC_FUNCTIONS, ccFixed } from './midiTables'
import { columns } from './userSetup'

describe('PROGRAM CHANGE / CONTROL CHANGE lists (RM p168-172)', () => {
  it('default program changes recall scenes 1-300', () => {
    const m = createMidiSetup()
    expect(pcEvent(m, 1, 1)).toEqual({ type: 'SCENE', dest: 0, lib: 1 })
    expect(pcEvent(m, 3, 44).lib).toBe(300)
    expect(pcEvent(m, 3, 45).type).toBe('NO ASSIGN')
  })
  it('edit, CLEAR ALL, INITIALIZE ALL', () => {
    const m = createMidiSetup()
    setPc(m, 1, 2, { type: 'EFFECT', dest: 3, lib: 5 })
    expect(pcEvent(m, 1, 2).type).toBe('EFFECT')
    resetList(m.pc, 'clear')
    expect(pcEvent(m, 1, 1).type).toBe('NO ASSIGN')
    resetList(m.pc, 'default')
    expect(pcEvent(m, 1, 2).type).toBe('SCENE')
  })
  it('BANK in Single mode gives 128 banks', () => {
    const m = createMidiSetup()
    expect(pcRowCount(m)).toBe(128 * 128)
    m.pcMode = 'MULTI'
    expect(pcRowCount(m)).toBe(16 * 128)
  })
  it('control change defaults and fixed rows', () => {
    const m = createMidiSetup()
    expect(ccEvent(m, 1)).toEqual({ fn: 'FADER H', p1: 'INPUT', p2: 'CH1' })
    expect(ccEvent(m, 33).p2).toBe('CH32')
    expect(ccFixed(0)).toBe('BANK SELECT MSB')
    expect(setCc(m, 0, { fn: 'CH ON', p1: 'INPUT', p2: 'CH1' })).toBe(false)
    expect(setCc(m, 7, { fn: 'CH ON', p1: 'INPUT', p2: 'CH1' })).toBe(true)
    expect(ccEvent(m, 7).fn).toBe('CH ON')
  })
  it('control change table columns (Data List p22-25)', () => {
    const [modes, p1, p2] = columns(CC_FUNCTIONS, { fn: 'MIX/MATRIX SEND', p1: 'MIX1 ON', p2: 'CH1' })
    expect(modes).toContain('SURROUND PAN')
    expect(p1.length).toBe(24 + 8 + 24 + 8 + 24 + 8 + 24 + 8 + 12 + 4)
    expect(p2.length).toBe(88)
    expect(columns(CC_FUNCTIONS, { fn: 'EFFECT', p1: 'PARAM 32 L', p2: 'RACK1' })[1]).toContain('PARAM 32 L')
  })
})

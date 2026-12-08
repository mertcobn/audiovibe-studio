import { describe, expect, it } from 'vitest'
import {
  createRecallSafe,
  dcaSafeStatus,
  globalSafeParams,
  isRecallSafe,
  paramsOf,
  safeStatus,
  setAllSafe,
  toggleDcaSafe,
  toggleSafeParam,
  toggleWithSend,
} from './recallSafe'

describe('Recall Safe (RM p73-76)', () => {
  it('starts with ALL selected and SAFE off on every channel (RM p75 *1)', () => {
    const r = createRecallSafe()
    expect(r.channels.CH1).toEqual({ safe: false, all: true, params: [], withSend: true })
    expect(safeStatus(r, 'CH1')).toBe('off')
    expect(isRecallSafe(r, 'CH1', 'FADER')).toBe(false)
  })

  it('a parameter is safe only while the SAFE button is on (RM p73 NOTE)', () => {
    const r = createRecallSafe()
    toggleSafeParam(r, 'CH1', 'FADER')
    expect(isRecallSafe(r, 'CH1', 'FADER')).toBe(false)
    r.channels.CH1.safe = true
    expect(isRecallSafe(r, 'CH1', 'FADER')).toBe(true)
    expect(isRecallSafe(r, 'CH1', 'EQ')).toBe(false)
    expect(safeStatus(r, 'CH1')).toBe('some')
  })

  it('ALL and single parameters exclude each other', () => {
    const r = createRecallSafe()
    toggleSafeParam(r, 'MIX1', 'EQ')
    expect(r.channels.MIX1.all).toBe(false)
    toggleSafeParam(r, 'MIX1', 'ALL')
    expect(r.channels.MIX1).toMatchObject({ all: true, params: [] })
    r.channels.MIX1.safe = true
    expect(safeStatus(r, 'MIX1')).toBe('all')
    expect(isRecallSafe(r, 'MIX1', 'CH ON')).toBe(true)
  })

  it('buttons per channel type (RM p75 table)', () => {
    expect(paramsOf('CH1')).toContain('DIRECT OUT')
    expect(paramsOf('STIN1')).not.toContain('INSERT') // RM p75 NOTE
    expect(paramsOf('MIX1')).not.toContain('HA')
    expect(paramsOf('MTRX1')).toContain('BAL')
    expect(paramsOf('MTRX1')).not.toContain('MATRIX SEND')
    expect(paramsOf('ST')).toContain('BAL')
    expect(paramsOf('MONO')).not.toContain('BAL')
  })

  it('both sides of a stereo channel share the settings', () => {
    const r = createRecallSafe()
    r.channels.STIN2.safe = true
    expect(isRecallSafe(r, 'STIN2R', 'FADER')).toBe(true)
    r.channels.ST.safe = true
    expect(isRecallSafe(r, 'STL', 'NAME')).toBe(true)
  })

  it('APPLY TO ALL INPUT applies the parameter selection to every input, not to outputs', () => {
    const r = createRecallSafe()
    r.applyAll.input = true
    toggleSafeParam(r, 'CH3', 'HA')
    expect(r.channels.CH70.params).toEqual(['HA'])
    expect(r.channels.STIN8.params).toEqual(['HA'])
    expect(r.channels.MIX1.all).toBe(true)
    expect(r.channels.CH70.safe).toBe(false) // SAFE stays per channel
    toggleSafeParam(r, 'CH3', 'DIRECT OUT')
    expect(r.channels.STIN8.params).toEqual(['HA']) // ST IN has no DIRECT OUT
  })

  it('WITH MIX SEND toggles', () => {
    const r = createRecallSafe()
    toggleWithSend(r, 'MIX4')
    expect(r.channels.MIX4.withSend).toBe(false)
    expect(r.channels.MIX5.withSend).toBe(true)
  })

  it('global INPUT PATCH makes INPUT PATCH, INSERT PATCH and DIRECT OUT of the inputs safe (RM p75)', () => {
    const r = createRecallSafe()
    r.global['INPUT PATCH'] = true
    expect(globalSafeParams(r, 'CH1')).toEqual(['INPUT PATCH', 'INSERT PATCH', 'DIRECT OUT'])
    expect(isRecallSafe(r, 'CH1', 'DIRECT OUT')).toBe(true) // SAFE off, still safe
    expect(globalSafeParams(r, 'STIN1')).toEqual(['INPUT PATCH'])
    expect(globalSafeParams(r, 'MIX1')).toEqual([])
  })

  it('DCA: LEVEL/ON and NAME together, ALL turns them off (RM p76)', () => {
    const r = createRecallSafe()
    toggleDcaSafe(r, 0, 'levelOn')
    toggleDcaSafe(r, 0, 'name')
    expect(r.dcas[0]).toEqual({ all: false, levelOn: true, name: true })
    expect(dcaSafeStatus(r, 0)).toBe('some')
    toggleDcaSafe(r, 0, 'all')
    expect(r.dcas[0]).toEqual({ all: true, levelOn: false, name: false })
    expect(dcaSafeStatus(r, 0)).toBe('all')
  })

  it('CLEAR ALL turns SAFE and the globals off but keeps the parameter selection (RM p74)', () => {
    const r = createRecallSafe()
    toggleSafeParam(r, 'CH1', 'EQ')
    setAllSafe(r, true)
    expect(r.channels.MONO.safe).toBe(true)
    expect(r.global.HA).toBe(true)
    expect(r.geq.every(Boolean)).toBe(true)
    setAllSafe(r, false)
    expect(r.channels.CH1).toMatchObject({ safe: false, params: ['EQ'] })
    expect(r.global.HA).toBe(false)
  })
})

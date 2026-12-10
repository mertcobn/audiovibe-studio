import { describe, expect, it } from 'vitest'
import { channelOf, groupBank, inputBank, meterNode, stripNumber } from './banks'
import { faderDb, faderPos, formatDb } from './fader'
import { createX32State, OFF_DB } from './state'

describe('X32 banks and faders', () => {
  it('lays out the four input layers and the four group layers', () => {
    expect(inputBank(0)[0]).toBe('ch1')
    expect(inputBank(1)[15]).toBe('ch32')
    expect(inputBank(2)[8]).toBe('fx1')
    expect(inputBank(3)[0]).toBe('bus1')
    expect(groupBank(0)[7]).toBe('dca8')
    expect(groupBank(2)[0]).toBe('bus9')
    expect(groupBank(3)).toEqual(['mtx1', 'mtx2', 'mtx3', 'mtx4', 'mtx5', 'mtx6', null, 'mainc'])
  })

  it('finds what a fader id stands for, and its meter', () => {
    const s = createX32State()
    expect(channelOf(s, 'bus3')).toBe(s.buses[2])
    expect(channelOf(s, 'dca2')).toBe(s.dcas[1])
    expect(channelOf(s, 'x')).toBeNull()
    expect(meterNode('ch1')).toBe(0)
    expect(meterNode('bus1')).toBe(48)
    expect(meterNode('dca1')).toBe(-1)
    expect(stripNumber('fx4')).toBe('2R')
  })

  it('follows the fader law both ways', () => {
    expect(faderDb(1)).toBe(10)
    expect(faderDb(0.75)).toBe(0)
    expect(faderDb(0.25)).toBe(-30)
    expect(faderDb(0)).toBe(OFF_DB)
    for (const db of [10, 0, -5, -10, -20, -45, -70]) expect(faderDb(faderPos(db))).toBeCloseTo(db)
    expect(formatDb(OFF_DB)).toBe('-∞')
    expect(formatDb(3)).toBe('+3.0')
  })
})

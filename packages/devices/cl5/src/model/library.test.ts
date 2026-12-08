import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { eqSettings } from './eq'
import { createDynamics, RATIOS } from './dynamics'
import { linkChannels, groupOf } from './chlink'
import { headAmpOf } from './headamp'
import {
  canRecall, clearEntry, createLibraries, dynSlots, isConflict, recallChannel, recallDyn, recallEq, renameEntry, snapshotChannel, storeEntry,
} from './library'

const c = createInitialConsole()

describe('libraries (OM p23-26, RM p64, p299)', () => {
  it('read-only preset counts: input EQ 40, output EQ 3, dynamics 41, channel 1', () => {
    const count = (r: Record<number, { readOnly: boolean }>) => Object.values(r).filter((e) => e.readOnly).length
    expect(count(c.libraries.inputEq)).toBe(40)
    expect(count(c.libraries.outputEq)).toBe(3)
    expect(count(c.libraries.dynamics)).toBe(41)
    expect(count(c.libraries.inputCh)).toBe(1)
    expect(count(c.libraries.outputCh)).toBe(1)
  })

  it('STORE writes a free number but never a read-only preset; CLEAR and rename skip presets too', () => {
    const buf = eqSettings(c.channels.CH1, 'CH1')
    const d = produce(c, (x) => {
      expect(storeEntry(x.libraries, 'inputEq', 1, 'x', buf)).toBe(false)
      expect(storeEntry(x.libraries, 'inputEq', 41, 'My Kick', buf)).toBe(true)
      renameEntry(x.libraries, 'inputEq', 1, 'hacked')
      expect(clearEntry(x.libraries, 'inputEq', 1)).toBe(false)
    })
    expect(d.libraries.inputEq[41].title).toBe('My Kick')
    expect(d.libraries.inputEq[1].title).toBe(c.libraries.inputEq[1].title)
    const e = produce(d, (x) => void clearEntry(x.libraries, 'inputEq', 41))
    expect(e.libraries.inputEq[41]).toBeUndefined()
  })

  it('a stored item is a snapshot of the settings at the time of STORE', () => {
    const d = produce(c, (x) => {
      x.channels.CH1.eq.bands[0].gain = 5
      storeEntry(x.libraries, 'inputEq', 50, 'A', eqSettings(x.channels.CH1, 'CH1'))
      x.channels.CH1.eq.bands[0].gain = -3
    })
    expect(d.libraries.inputEq[50].data.eq.bands[0].gain).toBe(5)
    const r = produce(d, (x) => recallEq(x, 'CH7', x.libraries.inputEq[50]))
    expect(r.channels.CH7.eq.bands[0].gain).toBe(5)
  })

  it('EQ items recall only to the same side; dynamics only into a processor offering the type', () => {
    expect(canRecall('inputEq', c.libraries.inputEq[1], 'CH1')).toBe(true)
    expect(canRecall('inputEq', c.libraries.inputEq[1], 'MIX1')).toBe(false)
    const gate = { title: 'g', readOnly: false, data: createDynamics('GATE') }
    expect(canRecall('dynamics', gate, 'CH1', 0)).toBe(true)
    expect(canRecall('dynamics', gate, 'CH1', 1)).toBe(false)
    expect(canRecall('dynamics', gate, 'MIX1', 0)).toBe(false)
    expect(canRecall('dynamics', undefined, 'CH1', 0)).toBe(false)
    expect(dynSlots(gate)).toBe('1')
    expect(dynSlots({ ...gate, data: createDynamics('COMPRESSOR') })).toBe('1 2')
  })

  it('dynamics recall replaces the processor', () => {
    const e = { title: 'x', readOnly: false, data: { ...createDynamics('EXPANDER'), threshold: -40 } }
    const d = produce(c, (x) => recallDyn(x, 'CH3', 0, e))
    expect(d.channels.CH3.dynamics[0]).toMatchObject({ type: 'EXPANDER', threshold: -40 })
  })

  it('channel library: stores parameters and head amp, keeps name and patch, leaves the link group', () => {
    const src = produce(c, (x) => {
      x.channels.CH1.fader = 700
      x.channels.CH1.eq.bands[1].gain = 4
      headAmpOf(x, 'CH1')!.gain = 30
      storeEntry(x.libraries, 'inputCh', 1, 'Kick', snapshotChannel(x, 'CH1'))
      linkChannels(x, ['CH5', 'CH6'])
    })
    const d = produce(src, (x) => recallChannel(x, 'CH5', x.libraries.inputCh[1]))
    expect(d.channels.CH5.fader).toBe(700)
    expect(d.channels.CH5.eq.bands[1].gain).toBe(4)
    expect(d.channels.CH5.name).toBe(src.channels.CH5.name)
    expect(headAmpOf(d, 'CH5')!.gain).toBe(30)
    expect(groupOf(d, 'CH5')).toBeUndefined()
  })

  it('an ST IN item recalled into a mono channel does not carry LR-MONO SELECT', () => {
    const src = produce(c, (x) => {
      x.channels.STIN1L.lrMono = 'LL'
      storeEntry(x.libraries, 'inputCh', 5, 'st', snapshotChannel(x, 'STIN1L'))
    })
    const d = produce(src, (x) => recallChannel(x, 'CH3', x.libraries.inputCh[5]))
    expect(d.channels.CH3.lrMono).toBe('LR')
    const e = produce(src, (x) => recallChannel(x, 'STIN2L', x.libraries.inputCh[5]))
    expect(e.channels.STIN2L.lrMono).toBe('LL')
  })

  it('output channel library: another type is a CONFLICT but recalls, missing parameters get defaults', () => {
    const src = produce(c, (x) => {
      x.channels.MTRX1.fader = 600
      storeEntry(x.libraries, 'outputCh', 1, 'Mtx', snapshotChannel(x, 'MTRX1'))
    })
    const e = src.libraries.outputCh[1]
    expect(isConflict(e, 'MIX1')).toBe(true)
    expect(isConflict(e, 'MTRX2')).toBe(false)
    const d = produce(src, (x) => recallChannel(x, 'MIX1', e))
    expect(d.channels.MIX1.fader).toBe(600)
    expect(d.channels.MIX1.sends.length).toBe(8) // MATRIX sends were not in the item
  })
})

describe('Data List presets (RM p255-257)', () => {
  const libs = createLibraries()
  it('40 input EQ presets with the listed bands (HIGH first in the model)', () => {
    expect(Object.keys(libs.inputEq)).toHaveLength(40)
    const bd1 = libs.inputEq[1]
    expect(bd1.title).toBe('Bass Drum 1')
    expect(bd1.data.eq.bands[3]).toEqual({ type: 'peak', gain: 3.5, freq: 100, q: 1.25 }) // LOW
    expect(bd1.data.eq.bands[0]).toMatchObject({ type: 'hshelf', gain: 4, freq: 5300 }) // HIGH
    expect(libs.inputEq[2].data.eq.bands[0]).toMatchObject({ type: 'lpf', freq: 12500 })
    expect(libs.inputEq[40].title).toBe('Narrator')
    expect(libs.inputEq[36].data.eq.bands[2].gain).toBe(-13)
  })

  it('41 dynamics presets in Data List order with their values', () => {
    expect(Object.keys(libs.dynamics)).toHaveLength(41)
    expect(libs.dynamics[2].data).toMatchObject({ type: 'DUCKING', threshold: -19, range: -22, attack: 93, hold: 1200, decay: 6320 })
    expect(libs.dynamics[5].data).toMatchObject({ type: 'DE-ESSER', freq: 2000, deType: 'HPF', q: 1.6 })
    expect(libs.dynamics[39].data).toMatchObject({ type: 'COMPRESSOR', threshold: 0, ratio: RATIOS.indexOf(Infinity), knee: 0, release: 319 })
    expect(libs.dynamics[38].data).toMatchObject({ type: 'COMPANDER-S', width: 90, release: 3900 })
    for (const e of Object.values(libs.dynamics)) expect(e.data.ratio).toBeGreaterThanOrEqual(0)
  })
})

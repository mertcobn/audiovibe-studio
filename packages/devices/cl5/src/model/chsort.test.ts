import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import {
  canExecute,
  canPick,
  copyChannels,
  createSortSelection,
  defaultChannels,
  moveChannel,
  moveMap,
  pressSortSel,
  type SortSelection,
} from './chsort'
import { dbToStep } from './fader'
import { linkChannels } from './chlink'

function picked(mode: SortSelection['mode'], ...units: string[]): SortSelection {
  const s = createSortSelection(mode)
  for (const u of units) pressSortSel(s, u)
  return s
}

describe('CH SORT selection (RM p81-84)', () => {
  it('COPY: first [SEL] picks the source, later keys toggle destinations of the same kind', () => {
    const s = picked('copy', 'CH1', 'CH3', 'STIN2', 'MIX1', 'CH5')
    expect(s.source).toBe('CH1')
    expect(s.dests).toEqual(['CH3', 'STIN2', 'CH5']) // MIX1 is not an input channel
    pressSortSel(s, 'CH3')
    expect(s.dests).toEqual(['STIN2', 'CH5'])
    expect(canExecute(s)).toBe(true)
  })

  it('COPY groups: STEREO with MONO, MIX with MIX, MATRIX with MATRIX (RM p81)', () => {
    expect(picked('copy', 'ST', 'MONO', 'MIX1').dests).toEqual(['MONO'])
    expect(picked('copy', 'MIX1', 'MIX2', 'MTRX1', 'ST').dests).toEqual(['MIX2'])
    expect(picked('copy', 'MTRX1', 'MTRX8', 'MIX8').dests).toEqual(['MTRX8'])
  })

  it('MOVE: input channels or ST IN channels only, one destination (RM p82-83)', () => {
    expect(picked('move', 'MIX1').source).toBeNull()
    const s = picked('move', 'CH5', 'STIN1', 'CH2')
    expect(s.dests).toEqual(['CH2'])
    pressSortSel(s, 'CH9')
    expect(s.dests).toEqual(['CH9'])
    expect(canPick(picked('move', 'STIN1'), 'STIN4')).toBe(true)
    expect(canPick(picked('move', 'STIN1'), 'CH4')).toBe(false)
  })

  it('DEFAULT: any channel, each key toggles (RM p84)', () => {
    const s = picked('default', 'CH1', 'MIX3', 'ST', 'CH1')
    expect(s.dests).toEqual(['MIX3', 'ST'])
  })

  it('MIX/MATRIX copy needs at least one COPY TARGET button on', () => {
    const s = picked('copy', 'MIX1', 'MIX2')
    s.module = false
    s.withSend = false
    expect(canExecute(s)).toBe(false)
  })
})

describe('COPY (RM p81-82)', () => {
  const edit = (c: ConsoleState, fn: (d: ConsoleState) => void) => produce(c, fn)

  it('copies the channel settings to every destination, but not its patching', () => {
    let c = createInitialConsole()
    c = edit(c, (d) => {
      const ch = d.channels.CH1
      ch.name = 'Kick'
      ch.fader = dbToStep(-5)
      ch.on = false
      ch.pan = -20
      ch.sends[3].level = dbToStep(-10)
      ch.dca[2] = true
      ch.insertIn = ['OMNI1', null]
      ch.cue = true
    })
    c = edit(c, (d) => copyChannels(d, picked('copy', 'CH1', 'CH3', 'CH4')))
    for (const id of ['CH3', 'CH4']) {
      const ch = c.channels[id]
      expect(ch.name).toBe('Kick')
      expect(ch.fader).toBe(dbToStep(-5))
      expect(ch.on).toBe(false)
      expect(ch.pan).toBe(-20)
      expect(ch.sends[3].level).toBe(dbToStep(-10))
      expect(ch.dca[2]).toBe(true)
      expect(ch.insertIn).toEqual([null, null])
      expect(ch.cue).toBe(false)
    }
    expect(c.patch.input.CH3).toBe('DANTE3')
    // The source is untouched and the copies are independent
    c = edit(c, (d) => void (d.channels.CH3.sends[3].level = 0))
    expect(c.channels.CH4.sends[3].level).toBe(dbToStep(-10))
  })

  it('a mono channel copied to an ST IN channel fills both sides', () => {
    let c = createInitialConsole()
    c = edit(c, (d) => void (d.channels.CH2.fader = dbToStep(0)))
    c = edit(c, (d) => copyChannels(d, picked('copy', 'CH2', 'STIN3')))
    expect(c.channels.STIN3L.fader).toBe(dbToStep(0))
    expect(c.channels.STIN3R.fader).toBe(dbToStep(0))
  })

  it('MIX: MODULE PARAMETERS copies the bus channel, WITH MIX SEND copies the sends to it', () => {
    let c = createInitialConsole()
    c = edit(c, (d) => {
      d.channels.MIX1.fader = dbToStep(-3)
      d.channels.CH7.sends[0] = { on: false, level: dbToStep(-12), pre: false, pan: 10 }
      d.channels.STIN1L.sends[0].level = dbToStep(-6)
    })
    const s = picked('copy', 'MIX1', 'MIX5')
    s.module = false
    c = edit(c, (d) => copyChannels(d, s))
    expect(c.channels.MIX5.fader).not.toBe(dbToStep(-3))
    expect(c.channels.CH7.sends[4]).toEqual({ on: false, level: dbToStep(-12), pre: false, pan: 10 })
    expect(c.channels.STIN1L.sends[4].level).toBe(dbToStep(-6))
    s.module = true
    s.withSend = false
    c = edit(c, (d) => copyChannels(d, s))
    expect(c.channels.MIX5.fader).toBe(dbToStep(-3))
  })

  it('MATRIX: WITH MATRIX SEND covers inputs and MIX/STEREO/MONO sends', () => {
    let c = createInitialConsole()
    c = edit(c, (d) => {
      d.channels.CH1.sends[24].level = dbToStep(-4) // CH1 → MATRIX1
      d.channels.MIX2.sends[0].level = dbToStep(-8) // MIX2 → MATRIX1
      d.channels.STL.sends[0].level = dbToStep(-2)
    })
    c = edit(c, (d) => copyChannels(d, picked('copy', 'MTRX1', 'MTRX3')))
    expect(c.channels.CH1.sends[26].level).toBe(dbToStep(-4))
    expect(c.channels.MIX2.sends[2].level).toBe(dbToStep(-8))
    expect(c.channels.STL.sends[2].level).toBe(dbToStep(-2))
  })
})

describe('MOVE (RM p82-83)', () => {
  it('the example of RM p82: 5 moves to 2, channels 2-4 shift up by one', () => {
    expect(moveMap('CH5', 'CH2')).toEqual({ CH5: 'CH2', CH2: 'CH3', CH3: 'CH4', CH4: 'CH5' })
    expect(moveMap('CH2', 'CH5')).toEqual({ CH2: 'CH5', CH3: 'CH2', CH4: 'CH3', CH5: 'CH4' })
    expect(moveMap('STIN1', 'STIN2')).toEqual({ STIN1L: 'STIN2L', STIN1R: 'STIN2R', STIN2L: 'STIN1L', STIN2R: 'STIN1R' })
  })

  it('moves settings, input patch, insert/direct out patching and link membership', () => {
    let c = createInitialConsole()
    c = produce(c, (d) => {
      d.channels.CH5.name = 'Vox'
      d.channels.CH2.name = 'Snare'
      d.patch.output.OMNIOUT1 = 'DO:CH5'
      d.patch.output.OMNIOUT2 = 'INS1:CH3'
      linkChannels(d, ['CH4', 'CH9'])
    })
    c = produce(c, (d) => moveChannel(d, 'CH5', 'CH2'))
    expect(c.channels.CH2.name).toBe('Vox')
    expect(c.channels.CH3.name).toBe('Snare')
    expect(c.patch.input.CH2).toBe('DANTE5')
    expect(c.patch.input.CH3).toBe('DANTE2')
    expect(c.patch.input.CH6).toBe('DANTE6')
    expect(c.patch.output.OMNIOUT1).toBe('DO:CH2')
    expect(c.patch.output.OMNIOUT2).toBe('INS1:CH4')
    expect([...c.links.input[0].members].sort()).toEqual(['CH5', 'CH9'])
  })
})

describe('DEFAULT (RM p84)', () => {
  it('returns the targets to Scene 000 and keeps the patch', () => {
    const factory = createInitialConsole()
    let c = produce(factory, (d) => {
      d.channels.CH1.name = 'Kick'
      d.channels.CH1.fader = dbToStep(0)
      d.channels.STL.on = false
      d.patch.input.CH1 = 'DANTE9'
    })
    c = produce(c, (d) => defaultChannels(d, ['CH1', 'ST']))
    expect(c.channels.CH1).toEqual(factory.channels.CH1)
    expect(c.channels.STL.on).toBe(true)
    expect(c.patch.input.CH1).toBe('DANTE9')
  })
})

describe('MOVE and Recall Safe', () => {
  it('the Recall Safe settings move with the channel', () => {
    let c = produce(createInitialConsole(), (d) => void (d.recallSafe.channels.CH5.safe = true))
    c = produce(c, (d) => moveChannel(d, 'CH5', 'CH2'))
    expect(c.recallSafe.channels.CH2.safe).toBe(true)
    expect(c.recallSafe.channels.CH5.safe).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole, type ConsoleState } from './console'
import {
  DIRECT_OUT_CATEGORIES,
  directOutSource,
  hasInsert,
  insertGroupOf,
  insertInCategories,
  insertOutCategories,
  insertOutSource,
  insertPasses,
  insertUse,
  insertWorks,
  portOfSource,
  pressInsertIn,
  pressSourcePort,
  setDirectOutPoint,
  setInsertPoint,
} from './insert'
import { inputChannelLevel } from './meter'
import { portName } from './patch'

const c = createInitialConsole()
const edit = (fn: (x: ConsoleState) => void) => produce(c, fn)

describe('insert and direct out factory state (RM p21-24 screenshots)', () => {
  it('insert off at PRE EQ, direct out off at PRE HPF, level 0.00', () => {
    expect(c.channels.CH1.insertOn).toBe(false)
    expect(c.channels.CH1.insertPoint).toBe('PRE EQ')
    expect(c.channels.CH1.directOutPoint).toBe('PRE HPF')
    expect(c.channels.CH1.insertIn).toEqual([null, null])
    expect(portOfSource(c.patch, insertOutSource('CH1', 1))).toBeNull()
  })

  it('ST IN channels have no insert; MIX, MATRIX, STEREO, MONO do', () => {
    expect(hasInsert('STIN1L')).toBe(false)
    expect(hasInsert('CH1')).toBe(true)
    expect(hasInsert('MTRX1')).toBe(true)
  })
})

describe('insert and direct out patching', () => {
  it('an insert out occupies one output port; pressing it again frees the port', () => {
    const src = insertOutSource('CH1', 1)
    const d = edit((x) => pressSourcePort(x.patch, src, 'OMNIOUT3'))
    expect(d.patch.output.OMNIOUT3).toBe(src)
    const moved = produce(d, (x) => pressSourcePort(x.patch, src, 'SLOT1-2'))
    expect(moved.patch.output.OMNIOUT3).toBeNull()
    expect(moved.patch.output['SLOT1-2']).toBe(src)
    const freed = produce(moved, (x) => pressSourcePort(x.patch, src, 'SLOT1-2'))
    expect(portOfSource(freed.patch, src)).toBeNull()
  })

  it('direct out patch replaces what fed the port (OMNI OUT 1 was MIX 1)', () => {
    const d = edit((x) => pressSourcePort(x.patch, directOutSource('CH5'), 'OMNIOUT1'))
    expect(d.patch.output.OMNIOUT1).toBe('DO:CH5')
  })

  it('insert in toggles', () => {
    const d = edit((x) => pressInsertIn(x.channels.CH1, 2, 'FX3L'))
    expect(d.channels.CH1.insertIn).toEqual([null, 'FX3L'])
    expect(produce(d, (x) => pressInsertIn(x.channels.CH1, 2, 'FX3L')).channels.CH1.insertIn[1]).toBeNull()
  })

  it('port categories follow RM p23 and p25, then the DANTE ports (Mert)', () => {
    const list = ['OMNI', 'SLOT 1', 'SLOT 2', 'SLOT 3', 'GEQ RACK', 'EFFECT RACK', 'PREMIUM RACK', 'DANTE1-32', 'DANTE33-64']
    expect(insertOutCategories('CH1').map((k) => k.label)).toEqual(list)
    expect(insertInCategories('MIX1').map((k) => k.label)).toEqual(list)
    expect(insertInCategories('CH1')[8].ports.at(-1)).toBe('DANTE64')
    expect(insertOutCategories('CH1')[4].ports).toHaveLength(16) // GEQ 1-8 for inputs
    expect(insertOutCategories('MIX1')[4].ports).toHaveLength(32) // GEQ 1-16 for outputs
    expect(insertInCategories('CH1')[5].ports[0]).toBe('FX1L')
    expect(DIRECT_OUT_CATEGORIES.map((k) => k.label)).toEqual(['OMNI/REC', 'SLOT 1', 'SLOT 2', 'SLOT 3', 'DANTE1-32', 'DANTE33-64'])
    expect(portName('FXIN1L')).toBe('FX1L(A)')
    expect(portName('GEQ3R')).toBe('GEQ3R(B)')
  })
})

describe('insert resources (RM p20)', () => {
  it('groups channels and counts patched inserts', () => {
    expect(insertGroupOf('CH17')?.label).toBe('CH17-CH32')
    expect(insertGroupOf('STL')?.limit).toBe(30)
    expect(insertGroupOf('MTRX3')?.limit).toBe(8)
    const d = edit((x) => {
      pressSourcePort(x.patch, insertOutSource('CH1', 1), 'OMNIOUT1')
      pressSourcePort(x.patch, insertOutSource('CH2', 2), 'OMNIOUT2')
      pressInsertIn(x.channels.CH1, 1, 'OMNI1')
    })
    expect(insertUse(d, insertGroupOf('CH1')!)).toEqual({ out: 2, in: 1 })
    expect(insertUse(d, insertGroupOf('CH17')!)).toEqual({ out: 0, in: 0 })
  })
})

describe('signal through an active insert', () => {
  const levels = { 1: [-10] }
  const lvl = (x: ConsoleState) => inputChannelLevel(x, 'CH1', levels, 'PRE FADER')

  it('insert off: signal passes', () => {
    expect(insertPasses(c, 'CH1')).toBe(true)
  })

  it('insert on with nothing patched loses the signal (plan §4.1)', () => {
    const d = edit((x) => void (x.channels.CH1.insertOn = true))
    expect(insertPasses(d, 'CH1')).toBe(false)
    expect(lvl(d)).toBe(-Infinity)
  })

  it('insert on with a send but no return loses the signal', () => {
    const d = edit((x) => {
      x.channels.CH1.insertOn = true
      pressSourcePort(x.patch, insertOutSource('CH1', 1), 'OMNIOUT1')
    })
    expect(lvl(d)).toBe(-Infinity)
  })

  it('a loop through an effect rack passes unprocessed (CLAUDE.md signal rule 4)', () => {
    const d = edit((x) => {
      x.channels.CH1.insertOn = true
      pressSourcePort(x.patch, insertOutSource('CH1', 1), 'FXIN2L')
      pressInsertIn(x.channels.CH1, 1, 'FX2L')
    })
    expect(insertPasses(d, 'CH1')).toBe(true)
    expect(lvl(d)).toBe(-10)
  })

  it('a return from an OMNI IN jack passes: the jack signal comes back (outboard gear; rackProc.ts channelInserts)', () => {
    const d = edit((x) => {
      x.channels.CH1.insertOn = true
      pressSourcePort(x.patch, insertOutSource('CH1', 1), 'OMNIOUT1')
      pressInsertIn(x.channels.CH1, 1, 'OMNI3')
    })
    expect(insertPasses(d, 'CH1')).toBe(true)
  })

  it('a return from another rack carries no signal', () => {
    const d = edit((x) => {
      x.channels.CH1.insertOn = true
      pressSourcePort(x.patch, insertOutSource('CH1', 1), 'FXIN2L')
      pressInsertIn(x.channels.CH1, 1, 'FX3L')
    })
    expect(lvl(d)).toBe(-Infinity)
  })

  it('a POST ON insert does not change the PRE FADER meter', () => {
    const d = edit((x) => {
      x.channels.CH1.insertOn = true
      x.channels.CH1.insertPoint = 'POST ON'
    })
    expect(lvl(d)).toBe(-10)
    expect(inputChannelLevel(d, 'CH1', levels, 'POST ON')).toBe(-Infinity)
  })
})

describe('APPLY TO ALL (RM p21, p24)', () => {
  it('sets the point of one channel, or of every input / output channel', () => {
    const one = edit((x) => setInsertPoint(x, 'CH1', 'POST ON', false))
    expect(one.channels.CH1.insertPoint).toBe('POST ON')
    expect(one.channels.CH2.insertPoint).toBe('PRE EQ')
    const all = edit((x) => setInsertPoint(x, 'CH1', 'PRE FADER', true))
    expect(all.channels.CH72.insertPoint).toBe('PRE FADER')
    expect(all.channels.MIX1.insertPoint).toBe('PRE EQ')
    const outs = edit((x) => setInsertPoint(x, 'MIX3', 'POST ON', true))
    expect(outs.channels.MONO.insertPoint).toBe('POST ON')
    expect(outs.channels.CH1.insertPoint).toBe('PRE EQ')
    const d = edit((x) => setDirectOutPoint(x, 'CH1', 'POST ON', true))
    expect(d.channels.CH40.directOutPoint).toBe('POST ON')
  })
})

describe('INSERT over the limit does not work (RM p20)', () => {
  // INSERT 1 of CH1-16 is 16; INSERT 2 of CH1 is the 17th: sent, never returned, it would cut the channel
  const full = (extra: boolean) =>
    edit((x) => {
      for (let i = 1; i <= 16; i++) {
        x.channels[`CH${i}`].insertIn[0] = `OMNI${((i - 1) % 8) + 1}`
        x.channels[`CH${i}`].insertOn = true
      }
      if (extra) x.channels.CH2.insertIn[1] = 'DANTE60'
    })
  it('the 17th insert is left out, INSERT 1 and the lower channel first', () => {
    const x = full(true)
    expect(insertWorks(x, 'CH16', 1)).toBe(true)
    expect(insertWorks(x, 'CH2', 2)).toBe(false)
    expect(insertPasses(x, 'CH2')).toBe(true)
  })
  it('within the limit every insert works', () => {
    const x = edit((y) => void (y.channels.CH2.insertIn[1] = 'DANTE60'))
    expect(insertWorks(x, 'CH2', 2)).toBe(true)
  })
})

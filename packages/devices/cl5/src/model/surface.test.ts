import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import {
  assignCentralogicFromMeter,
  centralogicStrips,
  createInitialSurface,
  isStripSelected,
  pressCentralogicBank,
  pressFunctionButton,
  pressSel,
  sendKnobIndices,
  sendLabel,
  stepSelected,
} from './surface'

const init = createInitialSurface()

describe('[SEL] keys', () => {
  it('selects a mono channel', () => {
    const s = produce(init, (d) => pressSel(d, 'CH5'))
    expect(s.selected).toBe('CH5')
    expect(isStripSelected(s, 'CH5')).toBe(true)
  })

  it('alternates L/R on a stereo pair strip (OM p11, p15)', () => {
    let s = produce(init, (d) => pressSel(d, 'ST'))
    expect(s.selected).toBe('STL')
    s = produce(s, (d) => pressSel(d, 'ST'))
    expect(s.selected).toBe('STR')
    s = produce(s, (d) => pressSel(d, 'ST'))
    expect(s.selected).toBe('STL')
    expect(isStripSelected(s, 'ST')).toBe(true)
  })

  it('ignores DCA and empty strips', () => {
    const s = produce(init, (d) => {
      pressSel(d, 'DCA1')
      pressSel(d, '')
    })
    expect(s.selected).toBe('CH1')
  })

  it('channel select field steps and wraps', () => {
    const s = produce(init, (d) => stepSelected(d, -1))
    expect(s.selected).toBe('MONO')
    expect(produce(s, (d) => stepSelected(d, 1)).selected).toBe('CH1')
  })
})

describe('Centralogic bank select (OM p28-29)', () => {
  it('short press assigns the bank and opens OVERVIEW', () => {
    const s = produce(init, (d) => pressCentralogicBank(d, 0, false))
    expect(centralogicStrips(s.centralogic.faderBank)[0]).toBe('CH1')
    expect(s.screen).toBe('OVERVIEW')
  })

  it('retain keeps the faders while OVERVIEW changes', () => {
    let s = produce(init, (d) => {
      d.centralogic.mode = 'output'
      pressCentralogicBank(d, 0, true) // hold DCA 1-8
      d.centralogic.mode = 'input'
      pressCentralogicBank(d, 1, false) // CH 9-16
    })
    expect(s.centralogic.retained).toBe(true)
    expect(centralogicStrips(s.centralogic.faderBank)[0]).toBe('DCA1')
    expect(centralogicStrips(s.centralogic.overviewBank)[0]).toBe('CH9')
    s = produce(s, (d) => pressCentralogicBank(d, 1, true))
    expect(s.centralogic.retained).toBe(false)
    expect(centralogicStrips(s.centralogic.faderBank)[0]).toBe('CH9')
  })

  it('while retained, a DCA bank cannot go to OVERVIEW', () => {
    const s = produce(init, (d) => {
      pressCentralogicBank(d, 0, true)
      d.centralogic.mode = 'output'
      pressCentralogicBank(d, 0, false)
    })
    expect(centralogicStrips(s.centralogic.overviewBank)[0]).toBe('CH1')
  })

  it('does not open OVERVIEW over METER (OM p21)', () => {
    const s = produce(init, (d) => {
      d.screen = 'METER'
      pressCentralogicBank(d, 0, false)
    })
    expect(s.screen).toBe('METER')
  })
})

describe('function access area', () => {
  it('pressing a lit button returns to the last mix screen (OM p20)', () => {
    let s = produce(init, (d) => pressFunctionButton(d, 'RACK'))
    expect(s.screen).toBe('RACK')
    s = produce(s, (d) => pressFunctionButton(d, 'RACK'))
    expect(s.screen).toBe('SELECTED_CHANNEL_VIEW')
  })
})

describe('SELECTED CHANNEL send knobs (OM p12)', () => {
  it('MIX1-16 then MIX17-24 + MATRIX1-8', () => {
    expect(sendKnobIndices(0).map(sendLabel)).toEqual(Array.from({ length: 16 }, (_, i) => `MIX${i + 1}`))
    const second = sendKnobIndices(1).map(sendLabel)
    expect(second[0]).toBe('MIX17')
    expect(second[7]).toBe('MIX24')
    expect(second[8]).toBe('MATRIX1')
    expect(second[15]).toBe('MATRIX8')
  })
})

describe('METER screen: meter group to Centralogic (RM p120 NOTE)', () => {
  it('assigns the bank and keeps the METER screen', () => {
    const s = produce(createInitialSurface(), (x) => {
      x.screen = 'METER'
      assignCentralogicFromMeter(x, 'output', 5)
    })
    expect(s.centralogic.mode).toBe('output')
    expect(s.centralogic.faderBank).toEqual({ mode: 'output', key: 5 })
    expect(s.screen).toBe('METER')
  })
})

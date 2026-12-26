import { describe, expect, it } from 'vitest'
import { createPm7State } from '../model/state'
import { rings, touchKnob } from '../model/screen'
import { fmtMs, valueText } from './format'
import { dialPos } from './geo'

describe('values and knobs as the screens draw them', () => {
  it('writes the times of the DYNAMICS pictures (OM p.203)', () => {
    expect([0, 3.148, 290.6, 2.54, 323, 1500].map(fmtMs)).toEqual(['0', '3.148m', '290.6', '2.54m', '323m', '1.50s'])
  })
  it('writes Q with as few decimals as it needs (OM p.198, 203)', () => {
    const s = createPm7State()
    expect(valueText(s, 'ch 1', 'dyn1-keyQ')).toBe('0.7')
    s.channels[0].eq.bands[0].q = 0.56
    s.channels[0].eq.bands[1].q = 1.25
    s.channels[0].eq.bands[2].q = 4
    expect([1, 2, 3].map((n) => valueText(s, 'ch 1', `eq-q-${n}`))).toEqual(['0.56', '1.25', '4.0'])
  })
  it('stands at three o’clock for 0 dB and ends straight (OM p.208, 212)', () => {
    expect(dialPos(0)).toBeCloseTo(0.8, 3)
    expect([dialPos(-200), dialPos(10)]).toEqual([0, 1])
  })
  it('rings the touched knob purple and the others on the encoders white (OM p.105, 198, 203, 212)', () => {
    const s = createPm7State()
    Object.assign(s.ui, { popup: 'ch/dyn/1ch', popupBay: 1 })
    touchKnob(s, 'c|ch 1|dyn1-threshold', false)
    expect([rings(s, 1)('ch 1', 'dyn1-threshold'), rings(s, 1)('ch 1', 'dyn1-range')]).toEqual(['#b414c0', '#f0f2f6'])
    s.ui.popup = 'ch/st'
    touchKnob(s, 'c|ch 13|pan', false)
    expect([rings(s, 1)('ch 13', 'pan'), rings(s, 1)('ch 14', 'pan')]).toEqual(['#b414c0', '#f0f2f6'])
  })
})

import { describe, expect, it } from 'vitest'
import { createRecorder, REC_IN_CATEGORIES, recSourceText, toggleRecCue, turnRecGain, PB_OUT_CATEGORIES } from './recorder'
import { createFactoryPatch } from './patch'

describe('RECORDER (RM p173-178)', () => {
  it('REC IN is ST L/R at the factory', () => {
    const p = createFactoryPatch()
    expect([recSourceText(p.output.RECINL), recSourceText(p.output.RECINR)]).toEqual(['ST L', 'ST R'])
  })
  it('the two CUE buttons cannot both be on', () => {
    const r = createRecorder()
    toggleRecCue(r, 'in')
    toggleRecCue(r, 'out')
    expect([r.inCue, r.outCue]).toEqual([false, true])
  })
  it('gain stays in range', () => {
    expect(turnRecGain(23.5, 3, false)).toBe(24)
    expect(turnRecGain(0, 1, true)).toBe(0.1)
  })
  it('source lists', () => {
    expect(REC_IN_CATEGORIES.flatMap((c) => c.ports)).toContain('STL+C')
    expect(PB_OUT_CATEGORIES.flatMap((c) => c.ports).length).toBe(72 + 16)
  })
})

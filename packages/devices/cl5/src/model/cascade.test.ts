import { describe, expect, it } from 'vitest'
import { CASCADE_BUSES, createCascade, setCascadeIn, setCascadeOut } from './cascade'

describe('CASCADE patch (RM p221-222)', () => {
  it('37 buses, nothing patched at the factory', () => {
    const c = createCascade()
    expect(CASCADE_BUSES.length).toBe(37)
    expect(Object.values(c.outPatch).every((p) => p === null)).toBe(true)
    expect([c.linkMode, c.commPort]).toEqual(['OFF', 'NONE'])
  })
  it('one input port may feed several buses', () => {
    const c = createCascade()
    setCascadeIn(c, 'MIX1', 'SLOT1-1')
    setCascadeIn(c, 'MIX2', 'SLOT1-1')
    expect([c.inPatch.MIX1, c.inPatch.MIX2]).toEqual(['SLOT1-1', 'SLOT1-1'])
    setCascadeIn(c, 'MIX1', 'SLOT1-1')
    expect(c.inPatch.MIX1).toBeNull()
  })
  it('an output port carries one bus: the previous assignment is cancelled', () => {
    const c = createCascade()
    setCascadeOut(c, 'MIX1', 'SLOT2-5')
    setCascadeOut(c, 'STL', 'SLOT2-5')
    expect(c.outPatch.MIX1).toBeNull()
    expect(c.outPatch.STL).toBe('SLOT2-5')
  })
})

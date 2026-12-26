import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { activeInputs, channelPorts, outputSources, rioOutJacks, usesSilk } from './patch'
import { createPm7State } from './state'

describe('PM7 patch', () => {
  const at = (src: string, units: number[] = [1, 2]) => channelPorts('pm7-1', units, [src])[0]
  it('a port name leads to the rear jack or the Rio input behind it', () => {
    expect(at('OMNI 3')).toBe('pm7-1:IN3')
    expect(at('AES 1')).toBe('pm7-1:AESIN12')
    expect(at('AES 8')).toBe('pm7-1:AESIN78')
    // the Rio with UNIT ID u fills DANTE (u-1)*32+1 …
    expect(at('DANTE 1')).toBe('Y1.1')
    expect(at('DANTE 34')).toBe('Y2.2')
  })
  it('nothing patched, a Rio that is not there, or a broken name: no port', () => {
    for (const src of ['', 'DANTE 97', 'DANTE 145', 'OMNI 9', 'AES 9', 'XYZ 1', 'OMNI 0']) expect(at(src)).toBeNull()
    expect(at('DANTE 34', [1])).toBeNull()
  })
  it('INPUT A or B is what the channel plays', () => {
    const s = produce(createPm7State(), (d) => {
      d.patch.inputs[0] = 'DANTE 1'
      d.patch.inputsB[0] = 'OMNI 1'
    })
    expect(activeInputs(s.patch)[0]).toBe('DANTE 1')
    expect(activeInputs(produce(s, (d) => { d.patch.useB[0] = true }).patch)[0]).toBe('OMNI 1')
  })
  it('SILK is in the OMNI IN head amps, not in a Rio (OM p.25)', () => {
    expect(usesSilk('OMNI 1')).toBe(true)
    expect(usesSilk('DANTE 1')).toBe(false)
  })
  it('every output jack and the Rio outputs have a source; Rio OUTPUTs follow the Dante ports', () => {
    const s = produce(createPm7State(), (d) => { d.patch.dante[17] = 'mix 3' })
    expect(outputSources(s)).toHaveLength(12 + 144)
    expect(outputSources(s)[12 + 17]).toBe('mix 3')
    expect(rioOutJacks([2, 9])).toContainEqual({ jack: 'Y2.OUT2', port: 12 + 17 })
    expect(rioOutJacks([2, 9])).toHaveLength(16)
  })
})

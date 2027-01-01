import { describe, expect, it } from 'vitest'
import { channelPort, channelPorts, OUTPUT_SOURCES, outputLabel, patchInputs, patchLabel, rioOutJacks, DANTE_OUTS } from './patch'
import { createDm7State } from './state'

describe('DM7 factory input patch (training video #5: Dante 1-64 on CH 33-96)', () => {
  it('CH 1-32 = rear INPUT 1-32, with or without a Rio', () => {
    expect(channelPort('dm7-1', 0, [])).toBe('dm7-1:IN1')
    expect(channelPort('dm7-1', 31, [])).toBe('dm7-1:IN32')
    expect(channelPort('dm7-1', 0, [1])).toBe('dm7-1:IN1')
    expect(channelPort('dm7-1', 32, [])).toBeNull()
  })

  it('Rio UNIT ID 1 fills DANTE 1-32 = CH 33-64 (Y1.n)', () => {
    expect(channelPort('dm7-1', 32, [1])).toBe('Y1.1')
    expect(channelPort('dm7-1', 63, [1])).toBe('Y1.32')
    expect(channelPort('dm7-1', 64, [1])).toBeNull()
  })

  it('UNIT ID 2 is CH 65-96; CH 33-64 play nothing when Y1 is missing', () => {
    const p = channelPorts('dm7-1', [2])
    expect(p[0]).toBe('dm7-1:IN1')
    expect(p[32]).toBeNull()
    expect(p[64]).toBe('Y2.1')
    expect(p[95]).toBe('Y2.32')
    expect(p).toHaveLength(120)
  })

  it('CH 97-120 take no Rio (FX returns), a third Rio is reached by hand-set DANTE 65 on', () => {
    const p = channelPorts('dm7-1', [1, 2, 3])
    expect(p[96]).toBeNull()
    expect(channelPort('dm7-1', 96, [3], 'DANTE 65')).toBe('Y3.1')
  })

  it('Rio Y(u) OUTPUT k plays the DM7 output port DANTE OUT (u-1)*16+k (after OMNI OUT 1-16 and AES/EBU 1/2, 3/4)', () => {
    expect(rioOutJacks([2])).toEqual(Array.from({ length: 16 }, (_, k) => ({ jack: `Y2.OUT${k + 1}`, port: 18 + 16 + k })))
    expect(rioOutJacks([5])).toEqual([])
  })

  it('CUE B L/R and MONITOR A/B METER OUT L/R are output sources (block diagram)', () => {
    expect(OUTPUT_SOURCES).toContain('cueBL')
    expect(outputLabel('cueBR')).toBe('CUE B R')
    expect(outputLabel('monBML')).toBe('MON B METER L')
  })

  it('the factory Dante output patch plays what the same-numbered OMNI OUT plays', () => {
    const f = createDm7State().patch.outputs
    expect(f.length).toBe(18 + DANTE_OUTS)
    expect(f[18]).toBe('mix1')
    expect(f[18 + 16 + 14]).toBe('stL')
  })
})

describe('DM7 input patch edited on the PATCH screen (RM p.161-162)', () => {
  it("'' keeps the factory rule; OMNI n, DANTE n and NONE are taken as set", () => {
    expect(channelPort('dm7-1', 32, [1], '')).toBe('Y1.1')
    expect(channelPort('dm7-1', 0, [1], 'OMNI 5')).toBe('dm7-1:IN5')
    expect(channelPort('dm7-1', 40, [], 'OMNI 32')).toBe('dm7-1:IN32')
    expect(channelPort('dm7-1', 0, [1, 2], 'DANTE 40')).toBe('Y2.8')
    expect(channelPort('dm7-1', 0, [1], 'DANTE 40')).toBeNull()
    expect(channelPort('dm7-1', 0, [1], 'NONE')).toBeNull()
    expect(channelPort('dm7-1', 0, [], 'OMNI 99')).toBe('dm7-1:IN1')
  })

  it('channelPorts follows the saved patch', () => {
    const inputs = Array.from({ length: 120 }, () => '')
    inputs[2] = 'OMNI 1'
    const p = channelPorts('dm7-1', [1], inputs)
    expect(p[32]).toBe('Y1.1')
    expect(p[2]).toBe('dm7-1:IN1')
  })

  it('the patch button names what the channel takes', () => {
    expect(patchLabel(32, [1], '')).toBe('DANTE 1')
    expect(patchLabel(32, [], '')).toBe('DANTE 1')
    expect(patchLabel(0, [1], '')).toBe('OMNI 1')
    expect(patchLabel(95, [], '')).toBe('DANTE 64')
    expect(patchLabel(96, [], '')).toBe('----')
    expect(patchLabel(3, [], 'NONE')).toBe('----')
    expect(patchLabel(3, [], 'OMNI 7')).toBe('OMNI 7')
  })

  it('sequential patch fills the next channels with the next ports of the category', () => {
    const inputs = Array.from({ length: 120 }, () => '')
    patchInputs(inputs, 4, 'OMNI 31', 4)
    expect(inputs.slice(4, 8)).toEqual(['OMNI 31', 'OMNI 32', '', ''])
    patchInputs(inputs, 118, 'DANTE 1', 5)
    expect(inputs.slice(118)).toEqual(['DANTE 1', 'DANTE 2'])
    patchInputs(inputs, 4, 'NONE', 2)
    expect(inputs.slice(4, 6)).toEqual(['NONE', 'NONE'])
  })

  it('output port sources: MIX 1-48, MATRIX 1-12, ST L/R, ST B L/R, MONITOR A/B L/R, CUE A/B L/R, none', () => {
    expect(OUTPUT_SOURCES).toHaveLength(48 + 12 + 2 + 2 + 6 + 4 + 6 + 120 + 1)
    expect(outputLabel('monBL')).toBe('MON B L')
    expect(outputLabel('monAC')).toBe('MON A C')
    expect(outputLabel('cueR')).toBe('CUE A R')
    expect(outputLabel('stbR')).toBe('ST B R')
    expect(outputLabel('mix3')).toBe('MIX 3')
    expect(outputLabel('mtx12')).toBe('MATRIX 12')
    expect(outputLabel('stL')).toBe('ST L')
    expect(outputLabel('off')).toBe('----')
    expect(outputLabel('junk')).toBe('----')
  })
})

describe('FX rack returns patch to input channels (RM p.349 FOR SEND RETURN)', () => {
  it("'FX 3' = FX2 L: label, no external port, fxReturns names the rack output", async () => {
    const { fxReturns } = await import('./patch')
    expect(patchLabel(112, [], 'FX 3')).toBe('FX2 L')
    expect(patchLabel(112, [], 'FX 4')).toBe('FX2 R')
    expect(channelPort('dm7-1', 112, [], 'FX 3')).toBeNull()
    const r = fxReturns(['FX 1', '', 'FX 32'])
    expect(r.slice(0, 4)).toEqual([0, -1, 31, -1])
  })
  it('the factory patch (training video #4, 9:13): FX 1-12 fed from MIX 37-48, returned on CH 97-120 (FX 1 on CH 97/98)', async () => {
    const { createDm7State } = await import('./state')
    const s = createDm7State()
    expect(s.patch.inputs.slice(96, 120)).toEqual(Array.from({ length: 24 }, (_, k) => `FX ${k + 1}`))
    expect(s.patch.inputs.slice(0, 96).every((x) => x === '')).toBe(true)
    expect(s.rack.fx.map((f) => f.src)).toEqual([...Array.from({ length: 12 }, (_, k) => 36 + k), -1, -1, -1, -1])
    expect(patchLabel(96, [], s.patch.inputs[96])).toBe('FX1 L')
    expect(patchLabel(97, [], s.patch.inputs[97])).toBe('FX1 R')
  })
})

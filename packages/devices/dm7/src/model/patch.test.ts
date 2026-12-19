import { describe, expect, it } from 'vitest'
import { channelPort, channelPorts, rioOutJacks } from './patch'

describe('DM7 input patch: Rio over Dante first, else INPUT n', () => {
  it('no Rio on the network: CH 1-32 = INPUT 1-32, the rest unpatched', () => {
    expect(channelPort('dm7-1', 0, [])).toBe('dm7-1:IN1')
    expect(channelPort('dm7-1', 31, [])).toBe('dm7-1:IN32')
    expect(channelPort('dm7-1', 32, [])).toBeNull()
  })

  it('Rio UNIT ID 1 feeds DANTE 1-32 = CH 1-32 (Y1.n)', () => {
    expect(channelPort('dm7-1', 0, [1])).toBe('Y1.1')
    expect(channelPort('dm7-1', 31, [1])).toBe('Y1.32')
    expect(channelPort('dm7-1', 32, [1])).toBeNull()
  })

  it('UNIT ID 2 is CH 33-64; CH 1-32 stay on INPUT when Y1 is missing', () => {
    const p = channelPorts('dm7-1', [2])
    expect(p[0]).toBe('dm7-1:IN1')
    expect(p[32]).toBe('Y2.1')
    expect(p[63]).toBe('Y2.32')
    expect(p).toHaveLength(120)
  })

  it('UNIT ID 4 stops at CH 120 (24 of its inputs)', () => {
    const p = channelPorts('dm7-1', [1, 2, 3, 4])
    expect(p[96]).toBe('Y4.1')
    expect(p[119]).toBe('Y4.24')
  })

  it('Rio OUTPUT 1-16 of each unit play like OMNI OUT 1-16', () => {
    expect(rioOutJacks([2])).toEqual(Array.from({ length: 16 }, (_, k) => ({ jack: `Y2.OUT${k + 1}`, omni: `OUT${k + 1}` })))
  })
})

import { describe, expect, it } from 'vitest'
import { listenRows, type Listener } from './listen'

const H = Math.SQRT1_2
const N = 4
/** Jack rows over 4 Rio inputs: RIO k carries input k at gain 1. */
const jacks: Record<string, number[]> = Object.fromEntries(
  [1, 2, 3, 4].map((k) => [`RIO${k}`, Array.from({ length: N }, (_, i) => (i === k - 1 ? 1 : 0))]),
)

describe('listening on the computer speakers (the old STAGE mix, CL5 CLAUDE.md signal chain 5)', () => {
  it('a centre speaker (wedge) plays −3 dB on each side', () => {
    const { main } = listenRows([{ place: 'C', sub: false, inputs: ['RIO1'] }], jacks, N)
    expect(main[0][0]).toBeCloseTo(H)
    expect(main[1][0]).toBeCloseTo(H)
  })

  it('L only left, R only right; listeners add up', () => {
    const l: Listener[] = [
      { place: 'L', sub: false, inputs: ['RIO1'] },
      { place: 'R', sub: false, inputs: ['RIO2'] },
      { place: 'L', sub: false, inputs: ['RIO2'] },
    ]
    const { main } = listenRows(l, jacks, N)
    expect(main[0]).toEqual([1, 1, 0, 0])
    expect(main[1]).toEqual([0, 1, 0, 0])
  })

  it('a stereo IEM: first input left, second right', () => {
    const { main } = listenRows([{ place: 'ST', sub: false, inputs: ['RIO3', 'RIO4'] }], jacks, N)
    expect(main[0]).toEqual([0, 0, 1, 0])
    expect(main[1]).toEqual([0, 0, 0, 1])
  })

  it('a sub goes to the low-pass path only', () => {
    const r = listenRows([{ place: 'R', sub: true, inputs: ['RIO1'] }], jacks, N)
    expect(r.main[1]).toEqual([0, 0, 0, 0])
    expect(r.sub[1]).toEqual([1, 0, 0, 0])
    expect(r.sub[0]).toEqual([0, 0, 0, 0])
  })

  it('an unplugged input or an unknown jack adds nothing', () => {
    const r = listenRows([{ place: 'ST', sub: false, inputs: [null, 'NOPE'] }], jacks, N)
    expect(r.main).toEqual([[0, 0, 0, 0], [0, 0, 0, 0]])
  })

  it('gains place a mono speaker by their L/R values (where you stand on the stage)', () => {
    const { main } = listenRows([{ place: 'C', sub: false, inputs: ['RIO1'], gains: [0.5, 0.25] }], jacks, N)
    expect(main).toEqual([[0.5, 0, 0, 0], [0.25, 0, 0, 0]])
  })

  it('gains scale a stereo in-ear', () => {
    const { main } = listenRows([{ place: 'ST', sub: false, inputs: ['RIO3', 'RIO4'], gains: [0.5, 0.5] }], jacks, N)
    expect(main).toEqual([[0, 0, 0.5, 0], [0, 0, 0, 0.5]])
  })
})

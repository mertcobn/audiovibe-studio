import { expect, it } from 'vitest'
import { newSent, processingMessages } from './engine'

it('an insert return reads the mixer inputs that play into its port, not the model column of the same number', () => {
  const graph = { eq: [], dyn: [], keys: [], racks: [], inserts: [[{ slot: -1, side: 0 as const, pre: false, col: 3 }, { slot: -1, side: 0 as const, pre: false, col: -1 }, { slot: 2, side: 1 as const, pre: true }]] }
  const [msg] = processingMessages(graph, newSent(), (c) => c, (c) => (c === 3 ? [7, 9] : []))
  expect(msg).toEqual({ t: 'inserts', nodes: [[{ slot: -1, side: 0, pre: false, cols: [7, 9] }, { slot: -1, side: 0, pre: false, cols: [] }, { slot: 2, side: 1, pre: true }]] })
})

import { expect, it } from 'vitest'
import { createRio3224DState, parseRio3224DState } from './state'

it('factory: on, +48V MASTER on, UNIT ID 1, DIP levers all up, 32 head amps at −6 dB', () => {
  const s = createRio3224DState()
  expect(s).toMatchObject({ version: 1, power: true, master48v: true, unitId: 1 })
  expect(s.dip).toEqual(Array(8).fill(false))
  expect(s.ha).toHaveLength(32)
  expect(s.ha[0]).toEqual({ gain: -6, phantom: false, hpf: false })
})

it('an older project kept only the UNIT ID: it stays, the rest is factory', () => {
  const s = parseRio3224DState({ unitId: 3 })
  expect(s.unitId).toBe(3)
  expect(s.power).toBe(true)
})

it('broken fields fall back to factory values one by one', () => {
  const s = parseRio3224DState({ power: false, master48v: 'x', unitId: 500, dip: [true, 'x'], ha: [{ gain: 30, phantom: true, hpf: 'no' }, null] })
  expect(s.power).toBe(false)
  expect(s.master48v).toBe(true)
  expect(s.unitId).toBe(1)
  expect(s.dip.slice(0, 3)).toEqual([true, false, false])
  expect(s.ha[0]).toEqual({ gain: 30, phantom: true, hpf: false })
  expect(s.ha[1]).toEqual({ gain: -6, phantom: false, hpf: false })
})

it('phantom power: the console\'s +48V reaches the input only with +48V MASTER on and the unit on', async () => {
  const { phantomOn } = await import('./state')
  const s = createRio3224DState()
  s.ha[4].phantom = true
  expect(phantomOn(s)).toEqual({ IN5: true })
  expect(phantomOn({ ...s, master48v: false })).toEqual({})
  expect(phantomOn({ ...s, power: false })).toEqual({})
})

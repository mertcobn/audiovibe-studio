import { expect, it } from 'vitest'
import { createRpio622State } from '@audiovibe/rpio622/model'
import { withRackOwn } from './Pm7Host'

it('writes the head amps no channel takes and SRC to the RPio622; nothing new gives the same object back', () => {
  const own = createRpio622State()
  const src = own.src.map((_, i) => i === 9)
  const next = withRackOwn(own, { ha: [{ input: 2, gain: 20, phantom: true }], src }) as typeof own
  expect(next.ha[2]).toMatchObject({ gain: 20, phantom: true })
  expect(next.src).toEqual(src)
  expect(withRackOwn(next, { ha: [{ input: 2, gain: 20, phantom: true }], src })).toBe(next)
})

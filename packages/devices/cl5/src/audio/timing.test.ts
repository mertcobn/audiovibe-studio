import { expect, it, vi } from 'vitest'
import { fastest } from './timing'

it('fastest: one run when it is under the limit', () => {
  const run = vi.fn()
  expect(fastest(1000, run)).toBeLessThan(1000)
  expect(run).toHaveBeenCalledTimes(1)
})

it('fastest: a slow run is measured again, at most three times, and the shortest is kept', () => {
  const times = [0, 50, 50, 60, 60, 65]
  const now = vi.spyOn(performance, 'now').mockImplementation(() => times.shift() ?? 0)
  const run = vi.fn()
  expect(fastest(5, run)).toBe(5)
  expect(run).toHaveBeenCalledTimes(3)
  now.mockRestore()
})

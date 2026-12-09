import { expect, it, vi } from 'vitest'

const calls = vi.hoisted(() => [] as unknown[])
vi.mock('./audio/engine', async (orig) => ({ ...(await orig<object>()), setOtherMix: (m: unknown) => calls.push(m) }))

const { factoryState, setOtherConsole } = await import('./device')

it('the other CL5 runs from its saved state; broken state is a factory console; null removes it', () => {
  setOtherConsole({ state: factoryState(), hear: 'phones', listeners: [] })
  const good = calls.at(-1) as { taps: { speakers: number[][] } }
  expect(good.taps.speakers.some((r) => r.some((g) => g !== 0))).toBe(true)
  setOtherConsole({ state: { app: 'nope' }, hear: 'phones', listeners: [] })
  expect(calls.at(-1)).toEqual(good)
  setOtherConsole({ state: factoryState(), hear: 'stage', listeners: [] })
  expect((calls.at(-1) as typeof good).taps.speakers.some((r) => r.some((g) => g !== 0))).toBe(false)
  setOtherConsole(null)
  expect(calls.at(-1)).toBeNull()
})

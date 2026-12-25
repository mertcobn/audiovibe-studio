import { expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ clicks: [] as string[][], clock: [] as unknown[] }))
vi.mock('./audio/engine', async (orig) => ({
  ...(await orig<object>()),
  initAudio: async () => {},
  padClick: (ports: string[]) => h.clicks.push(ports),
  setMix: (...a: unknown[]) => h.clock.push(a[6]),
}))
const { exportState, importState, resetState, setHeadAmps, getHeadAmps, startAudio } = await import('./device')
const { useStore } = await import('./ui/store')

const gain = (n: number, g: number) => useStore.getState().editConsole((c) => void (c.dante.ha[1][n - 1].gain = g))

it('the head amp PAD switches between +17 and +18 dB: a click on that input, both ways (RM p29)', () => {
  resetState()
  startAudio('/x/')
  gain(25, 16)
  h.clicks.length = 0
  gain(25, 17)
  expect(h.clicks).toEqual([])
  gain(25, 18)
  gain(25, 40)
  gain(25, 10)
  expect(h.clicks).toEqual([['Y1.25'], ['Y1.25']])
  // from the Rio's own panel too
  const ha = getHeadAmps(1)
  ha[2] = { ...ha[2], gain: 30 }
  ha[3] = { ...ha[3], gain: 5 }
  h.clicks.length = 0
  setHeadAmps(ha, 1)
  expect(h.clicks).toEqual([['Y1.4']])
  // the panel's own starting gains (the user's sounds): no click as the project opens
  ha[3] = { ...ha[3], gain: 40 }
  setHeadAmps(ha, 1, true)
  expect(h.clicks).toHaveLength(1)
})

it('a console that is loaded does not click', () => {
  gain(25, 40)
  const saved = exportState()
  h.clicks.length = 0
  resetState()
  importState(saved)
  expect(h.clicks).toEqual([])
})

it('the mixer knows whether the master word clock is locked (RM p219)', () => {
  resetState()
  expect(h.clock.at(-1)).toEqual({ source: 'DANTE 48k', ok: true })
  useStore.getState().editConsole((c) => void (c.system.wordClock = 'WORD CLOCK IN'))
  expect(h.clock.at(-1)).toEqual({ source: 'WORD CLOCK IN', ok: false })
})

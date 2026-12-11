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

it('two CL5s patch the same Rio output: only the FOH drives it (model/jacks.ts yieldedJacks)', async () => {
  const { useStore } = await import('./ui/store')
  const { UNITY_STEP } = await import('./model/fader')
  const { exportState } = await import('./device')
  const patchOut1 = (x: import('./model/console').ConsoleState) => {
    x.channels.CH5.sends[0].level = UNITY_STEP
    x.channels.MIX1.fader = UNITY_STEP
    x.dante.outputPatch[1][0] = 1
  }
  useStore.getState().editConsole(patchOut1)
  const state = exportState()
  type M = { taps: { rioJacks: string[]; rioOut: number[][] } }
  const out1 = (m: M) => m.taps.rioOut[m.taps.rioJacks.indexOf('Y1.OUT1')].some((g) => g !== 0)
  // the other console is the monitor console: the loaded one (FOH) keeps OUTPUT 1
  setOtherConsole({ state, hear: 'stage', listeners: [], foh: false })
  expect(out1(calls.at(-1) as M)).toBe(false)
  // the other console is the FOH: it keeps OUTPUT 1
  setOtherConsole({ state, hear: 'stage', listeners: [], foh: true })
  expect(out1(calls.at(-1) as M)).toBe(true)
  // the loaded console lets go of OUTPUT 1: the other one drives it again
  setOtherConsole({ state, hear: 'stage', listeners: [], foh: false })
  useStore.getState().editConsole((x) => void (x.dante.outputPatch[1][0] = null))
  expect(out1(calls.at(-1) as M)).toBe(true)
  setOtherConsole(null)
})

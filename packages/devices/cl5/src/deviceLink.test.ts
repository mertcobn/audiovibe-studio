import { afterEach, expect, it, vi } from 'vitest'
import type { MixArgs } from './audio/engine'
import type { ConsoleState } from './model/console'

const h = vi.hoisted(() => ({ other: [] as unknown[], mine: [] as unknown[], gains: [] as Record<string, number>[] }))
vi.mock('./audio/engine', async (orig) => ({
  ...(await orig<object>()),
  initAudio: async () => {},
  setOtherMix: (m: unknown) => h.other.push(m),
  setMix: (basis: string[], graph: unknown, stages: unknown, taps: unknown) => h.mine.push({ basis, graph, stages, taps }),
  setRioGains: (g: Record<string, number>) => h.gains.push(g),
}))

const { exportState, resetState, setIoDevices, setOtherConsole, shareHeadAmps, startAudio, takeHeadAmps } = await import('./device')
const { useStore } = await import('./ui/store')
const { consoleDeviceId } = await import('./model/dante')
const { mountDevice, onlineDevices } = await import('./model/danteSetup')
const { UNITY_STEP } = await import('./model/fader')

const other = () => h.other.at(-1) as MixArgs
const mine = () => h.mine.at(-1) as MixArgs
const live = () => useStore.getState().console
const edit = (fn: (c: ConsoleState) => void) => useStore.getState().editConsole(fn)
const saved = (fn: (c: ConsoleState) => void) => {
  resetState()
  edit(fn)
  const s = exportState()
  resetState()
  return s
}
const consoleOf = (s: unknown) => (s as { console: ConsoleState }).console

afterEach(() => setOtherConsole(null))

/** MIX1 carries CH5 to DANTE 40. */
const send40 = (c: ConsoleState) => {
  c.channels.CH5.sends[0].level = UNITY_STEP
  c.channels.MIX1.fader = UNITY_STEP
  c.patch.output.DANTE40 = 'MIX1'
}
/** CH60 hears the other console's DANTE OUT 40. */
const hear40 = (from: number) => (c: ConsoleState) => {
  mountDevice(c.dante, 1, { id: consoleDeviceId(from), model: 'CL5', inputs: 64, outputs: 64 })
  c.dante.inputPatch[59] = { device: consoleDeviceId(from), ch: 40 }
  c.patch.input.CH60 = 'DANTE60'
}

it('the other CL5 is a device on the network while it is there, with a CONSOLE ID of its own', () => {
  resetState()
  setOtherConsole({ state: exportState(), hear: 'phones', listeners: [], foh: false })
  expect(onlineDevices().map((d) => d.label.slice(0, 4))).toEqual(['Y001', 'CL#2'])
  expect(live().system.danteSetup.consoleId).toBe(1)
  // this one is the monitor console: it is #2
  setOtherConsole({ state: exportState(), hear: 'phones', listeners: [], foh: true })
  expect(onlineDevices().map((d) => d.label.slice(0, 4))).toEqual(['Y001', 'CL#1'])
  expect(live().system.danteSetup.consoleId).toBe(2)
  setOtherConsole(null)
  expect(onlineDevices()).toHaveLength(1)
})

it('a Dante output of this console reaches the input of the other one', () => {
  const state = saved(hear40(1))
  startAudio('/x/')
  edit(send40)
  setOtherConsole({ state, hear: 'phones', listeners: [], foh: false })
  expect(other().basis).toContain('CL1.40')
  expect(mine().taps.links).toHaveLength(1)
  expect(mine().taps.links![0].some((g) => g !== 0)).toBe(true)
  expect(other().taps.links).toEqual([])
})

it('and the other way: this console hears the other one, until it leaves', () => {
  const state = saved(send40)
  startAudio('/x/')
  setOtherConsole({ state, hear: 'phones', listeners: [], foh: false })
  edit(hear40(2))
  expect(mine().basis).toContain('CL2.40')
  expect(other().taps.links![0].some((g) => g !== 0)).toBe(true)
  setOtherConsole(null)
  expect(mine().basis.some((p) => p.startsWith('CL'))).toBe(false)
})

it('one Rio, one gain: what this console sets the other one has too, live and in its saved state', () => {
  const state = saved((c) => void (c.dante.ha[1][4].gain = 10))
  setIoDevices([{ unit: 1, model: 'Rio3224-D' }])
  startAudio('/x/')
  setOtherConsole({ state, hear: 'phones', listeners: [], foh: false })
  edit((c) => void (c.dante.ha[1][4].gain = 33))
  const next = shareHeadAmps(state)
  expect(consoleOf(next).dante.ha[1][4].gain).toBe(33)
  // nothing else of the other console moves; equal settings give the same object back
  expect({ ...consoleOf(next), dante: null }).toEqual({ ...consoleOf(state), dante: null })
  expect(shareHeadAmps(next)).toBe(next)
  // a console that is loaded takes them
  resetState()
  takeHeadAmps(next)
  expect(live().dante.ha[1][4].gain).toBe(33)
  // broken or missing state: nothing happens
  takeHeadAmps({ app: 'nope' })
  expect(shareHeadAmps(undefined)).toBeUndefined()
  expect(live().dante.ha[1][4].gain).toBe(33)
})

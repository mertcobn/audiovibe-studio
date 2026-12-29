import { afterEach, expect, it, vi } from 'vitest'
import { exportFile, exportState, importState, onStateChange, parseFile, resetState } from './device'
import { useStore } from './ui/store'
import { useFrontPanel } from './ui/frontPanelStore'

afterEach(() => resetState())

const CH = Object.keys(useStore.getState().console.channels)[0]
const fader = () => useStore.getState().console.channels[CH].fader
const setFader = (v: number) =>
  useStore.setState((s) => ({ console: { ...s.console, channels: { ...s.console.channels, [CH]: { ...s.console.channels[CH], fader: v } } } }))

it('export → reset → import brings the console and the front-panel knobs back', () => {
  setFader(100)
  useFrontPanel.getState().setMonitorLevel(0.3)
  const saved = exportState()
  expect(saved).toMatchObject({ app: 'audiovibe.cl5', version: 1 })
  resetState()
  expect(fader()).not.toBe(100)
  expect(importState(saved)).toBe(true)
  expect(fader()).toBe(100)
  expect(useFrontPanel.getState().panel.monitorLevel).toBe(0.3)
})

it('a file saved under the old name opens and comes back under the new one', () => {
  setFader(55)
  const old = { ...(exportState() as object), app: 'cl5-demo-learning' }
  resetState()
  expect(importState(old)).toBe(true)
  expect(fader()).toBe(55)
  const r = parseFile(JSON.stringify(old))
  expect(r.ok && r.state).toMatchObject({ app: 'audiovibe.cl5' })
})

it('the saved state survives JSON, like a database row', () => {
  setFader(7)
  const roundTrip = JSON.parse(JSON.stringify(exportState()))
  resetState()
  expect(importState(roundTrip)).toBe(true)
  expect(fader()).toBe(7)
  expect(exportState()).toEqual({ ...(roundTrip as object), saved: expect.any(String) })
})

it('broken or foreign state opens the factory console and says so', () => {
  const factory = exportState()
  setFader(30)
  expect(importState({ app: 'x' })).toBe(false)
  expect(exportState()).toEqual({ ...(factory as object), saved: expect.any(String) })
  expect(importState(null)).toBe(false)
  expect(importState({ app: 'cl5-demo-learning', version: 1, console: { channels: 5 } })).toBe(false)
})

it('onStateChange fires on console or knob edits, not on selections', () => {
  const cb = vi.fn()
  const off = onStateChange(cb)
  useStore.setState({})
  expect(cb).not.toHaveBeenCalled()
  useFrontPanel.getState().setMonitorLevel(0.5)
  expect(cb).toHaveBeenCalledTimes(1)
  useStore.setState((s) => ({ console: { ...s.console } }))
  expect(cb).toHaveBeenCalledTimes(2)
  off()
  useFrontPanel.getState().setMonitorLevel(0.6)
  expect(cb).toHaveBeenCalledTimes(2)
})

it('file: export text parses back; foreign text gives an error', () => {
  const r = parseFile(exportFile())
  expect(r.ok).toBe(true)
  expect(parseFile('{"app":"audiovibe-workspace"}')).toEqual({ ok: false, error: expect.any(String) })
})

it('head amps: read, write only what differs, and report console changes', async () => {
  const { getHeadAmps, setHeadAmps, onHeadAmpChange } = await import('./device')
  const cb = vi.fn()
  const off = onHeadAmpChange(cb)
  const ha = getHeadAmps()
  expect(ha).toHaveLength(32)
  setHeadAmps(ha)
  expect(cb).not.toHaveBeenCalled()
  setHeadAmps(ha.map((h, i) => (i === 2 ? { gain: 40, phantom: true, hpf: true } : h)))
  expect(getHeadAmps()[2]).toMatchObject({ gain: 40, phantom: true, hpf: true })
  expect(cb).toHaveBeenCalledTimes(1)
  off()
})

it('the user\'s own sounds (plain start): a fresh console is factory-named with faders at 0 dB; a saved one loses the site\'s names', async () => {
  const { setStartup, convertStartup, getHeadAmps } = await import('./device')
  const saved = (() => { resetState(); return exportState() })()
  try {
    setStartup('plain')
    resetState()
    const c = useStore.getState().console
    expect(c.channels.CH1.name).toBe('ch 1')
    expect(c.channels.CH1.name).not.toBe('Kick In')
    expect(c.channels.CH40.fader).toBe(c.channels.CH1.fader)
    expect(getHeadAmps()[0].gain).toBe(-6)
    importState(saved)
    convertStartup('plain')
    expect(useStore.getState().console.channels.CH1.name).not.toBe('Kick In')
    expect(getHeadAmps()[0].gain).toBe(-6)
    convertStartup('lineCheck')
    expect(useStore.getState().console.channels.CH1.name).toBe('Kick In')
    expect(getHeadAmps()[0].gain).toBe(13)
    convertStartup('plain')
    expect(useStore.getState().console.channels.CH1.name).not.toBe('Kick In')
    expect(getHeadAmps()[0].gain).toBe(-6)
  } finally {
    setStartup('lineCheck')
  }
})

it('PREVIEW: the project keeps the live console, not the scene being looked at (RM p100)', () => {
  setFader(100)
  useStore.getState().togglePreview()
  setFader(5) // a previewed scene on the surface
  const saved = exportState() as { console: { channels: Record<string, { fader: number }> } }
  expect(saved.console.channels[CH].fader).toBe(100)
  expect(JSON.parse(exportFile()).console.channels[CH].fader).toBe(100)
  useStore.getState().togglePreview()
  expect(fader()).toBe(100)
})

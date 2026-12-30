// The source changes (the site's sounds ↔ the DAW): the line check's microphone gains go with it on the
// mixers fed by a Rio and on the X32, whether the workspace is open or not; what the user set stays.
import { act, waitFor } from '@testing-library/react'
import type { Pm7State } from '@audiovibe/pm7/host'
import { addDevice, markStartup, removeDevice, setDeviceState, toggleSource, type SourceKind, type Workspace } from '../../domain/workspace'
import { trackFeeds } from '../../domain/listen'
import { idOf, renderApp, type App } from '../../test/renderApp'

const NAME = 'Cumartesi provası'
beforeAll(async () => { await Promise.all([import('@audiovibe/dm7/host'), import('@audiovibe/pm7/host'), import('@audiovibe/x32'), import('@audiovibe/cl5')]) }, 60_000)

type Channel = { name: string; gain: number }
const MIXERS = {
  dm7: { first: 32, list: 'channels', gain: 20, plain: -6, live: async () => { const m = await import('@audiovibe/dm7/host'); return { state: () => m.dm7Live.getState().state, edit: m.editDm7, open: m.startupState('lineCheck') } } },
  pm7: { first: 0, list: 'channels', gain: 15, plain: -6, live: async () => { const m = await import('@audiovibe/pm7/host'); return { state: () => m.pm7Live.getState().state, edit: m.editPm7, open: m.startupState('lineCheck') } } },
  x32: { first: 0, list: 'strips', gain: 6, plain: 0, live: async () => { const m = await import('@audiovibe/x32'); return { state: () => m.x32Live.getState().state, edit: m.editX32, open: m.startupState('lineCheck') } } },
} as const

const update = (app: App, id: string, fn: (w: Workspace) => Workspace) => act(() => app.store.getState().update(id, fn))
const source = (app: App, id: string, kind: SourceKind) => update(app, id, (w) => (w.sources.includes(kind) ? w : toggleSource(w, kind)))

describe.each(['dm7', 'pm7', 'x32'] as const)('%s', (type) => {
  const mixer = MIXERS[type]
  const open = async (kind: SourceKind, saved: boolean) => {
    const app = await renderApp('/panel')
    const id = idOf(app, NAME)
    const live = await mixer.live()
    update(app, id, (w) => {
      let ws = w
      for (const d of w.devices.filter((x) => x.type === 'cl5')) ws = removeDevice(ws, d.id)
      const r = addDevice(ws, type)
      if (!r.ok) throw new Error(r.error)
      return saved ? setDeviceState(r.ws, `${type}-1`, live.open) : r.ws
    })
    source(app, id, kind)
    await app.router.navigate(`/w/${id}?tab=${type}-1`)
    await waitFor(() => expect(live.state()).toBeTruthy(), { timeout: 5000 })
    const ch = (k: number) => (live.state() as unknown as Record<string, Channel[]>)[mixer.list][mixer.first + k]
    const edit = (k: number, gain: number) => act(() => live.edit((d) => { (d as unknown as Record<string, Channel[]>)[mixer.list][mixer.first + k].gain = gain }))
    const leave = async () => { await app.router.navigate('/panel'); await waitFor(() => expect(live.state()).toBeNull()) }
    const back = async () => { await app.router.navigate(`/w/${id}?tab=${type}-1`); await waitFor(() => expect(live.state()).toBeTruthy()) }
    return { app, id, live, ch, edit, leave, back }
  }

  it('while it is open: to the DAW and back', async () => {
    const t = await open('builtin', false)
    expect(t.ch(0)).toMatchObject({ name: 'Kick In', gain: mixer.gain })
    t.edit(1, 9)
    source(t.app, t.id, 'daw')
    await waitFor(() => expect(t.ch(0).gain).toBe(mixer.plain))
    expect(t.ch(0).name).not.toBe('Kick In')
    expect(t.ch(1).gain).toBe(9)
    source(t.app, t.id, 'builtin')
    await waitFor(() => expect(t.ch(0)).toMatchObject({ name: 'Kick In', gain: mixer.gain }))
  })

  it('saved with the site\'s sounds, opened with the DAW, and back', async () => {
    const t = await open('daw', true)
    await waitFor(() => expect(t.ch(0).gain).toBe(mixer.plain))
    await t.leave()
    source(t.app, t.id, 'builtin')
    await t.back()
    await waitFor(() => expect(t.ch(0)).toMatchObject({ name: 'Kick In', gain: mixer.gain }))
  })

  it('a gain set with the DAW is kept the next time, also when the line check has the same', async () => {
    const t = await open('daw', true)
    await waitFor(() => expect(t.ch(0).gain).toBe(mixer.plain))
    t.edit(0, mixer.gain)
    await t.leave()
    await t.back()
    expect(t.ch(0).gain).toBe(mixer.gain)
  })
})

describe('pm7: the opening patch', () => {
  const open = async (kind: SourceKind | null, saved?: (s: Pm7State) => Pm7State) => {
    const { pm7Live, startupState } = await import('@audiovibe/pm7/host')
    const app = await renderApp('/panel')
    const id = idOf(app, NAME)
    update(app, id, (w) => {
      let ws: Workspace = { ...w, sources: [] }
      for (const d of w.devices.filter((x) => x.type === 'cl5')) ws = removeDevice(ws, d.id)
      const r = addDevice(ws, 'pm7')
      if (!r.ok) throw new Error(r.error)
      return saved ? setDeviceState(r.ws, 'pm7-1', markStartup(saved(startupState('plain')), 'plain')) : r.ws
    })
    if (kind) source(app, id, kind)
    await app.router.navigate(`/w/${id}?tab=pm7-1`)
    await waitFor(() => expect(pm7Live.getState().state).toBeTruthy(), { timeout: 5000 })
    return { app, id, inputs: () => pm7Live.getState().state!.patch.inputs }
  }

  it.each(['daw', 'upload'] as const)('a new console opens patched: %s', async (kind) => {
    expect((await open(kind)).inputs()[0]).toBe('DANTE 1')
  })
  it('with no sound it opens as from the factory; a source chosen before any edit patches it', async () => {
    const t = await open('silent')
    expect(t.inputs()[0]).toBe('')
    source(t.app, t.id, 'upload')
    await waitFor(() => expect(t.inputs()[0]).toBe('DANTE 1'))
  })
  it.each(['daw', 'upload'] as const)('a saved console keeps its own patch: %s', async (kind) => {
    const t = await open(kind, (s) => ({ ...s, patch: { ...s.patch, inputs: s.patch.inputs.map((_, i) => (i === 3 ? 'DANTE 9' : '')) } }))
    expect(t.inputs().slice(0, 4)).toEqual(['', '', '', 'DANTE 9'])
  })
})

describe('pm7: an RPio622 beside the Rio (Mert, 30 Dec 2026)', () => {
  const open = async () => {
    const { pm7Live, editPm7, channelPorts, activeInputs } = await import('@audiovibe/pm7/host')
    const app = await renderApp('/panel')
    const id = idOf(app, NAME)
    const add = (w: Workspace, type: string) => { const r = addDevice(w, type); if (!r.ok) throw new Error(r.error); return r.ws }
    update(app, id, (w) => {
      let ws: Workspace = { ...w, sources: [] }
      for (const d of w.devices) ws = removeDevice(ws, d.id)
      return add(add(ws, 'pm7'), 'rio3224d3')
    })
    source(app, id, 'builtin')
    await app.router.navigate(`/w/${id}?tab=pm7-1`)
    await waitFor(() => expect(pm7Live.getState().state?.online).toHaveLength(1), { timeout: 5000 })
    const now = () => app.store.getState().workspaces.find((w) => w.id === id)!
    /** Every track of the source on the channel of its number, through the box named. */
    const plays = (box: string) => {
      const { state, units } = pm7Live.getState()
      const ports = channelPorts('pm7-1', units, activeInputs(state!.patch), state!.racks.map((r) => r.unit))
      const feeds = trackFeeds(now(), 'pm7-1')
      expect(feeds).toHaveLength(26)
      for (const f of feeds) expect(ports[f.track]).toBe(f.port)
      expect(feeds.every((f) => f.port.startsWith(box))).toBe(true)
    }
    return { app, id, plays, live: pm7Live, edit: editPm7, now, add: (type: string) => update(app, id, (w) => add(w, type)), remove: (d: string) => update(app, id, (w) => removeDevice(w, d)) }
  }

  it.each([['not edited', false], ['edited', true]])('a console on screen, %s: the RPio622 comes to M1 by itself, the patch follows it there and back', async (_, edited) => {
    const t = await open()
    t.plays('Y1.')
    if (edited) act(() => t.edit((d) => { d.channels[3].gain = 41 }))
    t.add('rpio622')
    await waitFor(() => expect(t.live.getState().state!.racks.map((r) => r.unit)).toEqual([1]))
    t.plays('M1.')
    expect(t.live.getState().state!.patch.inputs[0]).toBe('RPIO 1')
    // the head amps are the console's, not the ones the new box came with
    expect([0, 3, 24].map((k) => t.live.getState().state!.channels[k].gain)).toEqual([15, edited ? 41 : 18, 35])
    await waitFor(() => expect((t.now().deviceState!['rpio622-1'] as { ha: { gain: number }[] }).ha[24].gain).toBe(35))
    t.remove('rpio622-1')
    await waitFor(() => expect(t.live.getState().state!.racks).toEqual([]))
    t.plays('Y1.')
    expect(t.live.getState().state!.channels[3].gain).toBe(edited ? 41 : 18)
  })

  it('what is saved is what was on screen', async () => {
    const t = await open()
    act(() => t.edit((d) => { d.channels[3].gain = 41 }))
    t.add('rpio622')
    await waitFor(() => expect(t.live.getState().state!.patch.inputs[0]).toBe('RPIO 1'))
    await t.app.router.navigate('/panel')
    await waitFor(() => expect(t.live.getState().state).toBeNull())
    const saved = t.now().deviceState!['pm7-1'] as Pm7State
    expect([saved.patch.inputs[0], saved.channels[3].gain]).toEqual(['RPIO 1', 41])
    await t.app.router.navigate(`/w/${t.id}?tab=pm7-1`)
    await waitFor(() => expect(t.live.getState().state?.racks).toHaveLength(1))
    t.plays('M1.')
  })
})

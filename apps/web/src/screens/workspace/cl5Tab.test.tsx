import { act, screen, waitFor, within } from '@testing-library/react'
import { vi } from 'vitest'
import { toggleSource } from '../../domain/workspace'
import { idOf, renderApp } from '../../test/renderApp'

// Gerçek CL5 yerine küçük bir sahte: bir sayı tutan "konsol".
const fake = vi.hoisted(() => {
  const listeners = new Set<() => void>()
  const api = {
    value: 0,
    imported: [] as unknown[],
    started: 0,
    suspended: 0,
    ha: Array.from({ length: 32 }, () => ({ gain: 20, phantom: false, hpf: false })),
    haSubs: new Set<() => void>(),
    setHa: 0,
    network: [] as { unit: number; model: string }[][],
    other: [] as unknown[],
    extra: [] as unknown[],
    took: [] as unknown[],
    identify: null as ((unit: number) => void) | null,
    startup: [] as string[],
    converted: [] as string[],
    change(v: number) {
      api.value = v
      listeners.forEach((l) => l())
    },
  }
  const mod = {
    CL5_CANVAS: { width: 2546, height: 1438 },
    CL5View: () => <div data-testid="cl5-console">{api.value}</div>,
    CL5RearView: ({ jacks, onJack }: { jacks: Record<string, { plugged: boolean }>; onJack: (id: string) => void }) => (
      <div data-testid="cl5-rear">
        {Object.entries(jacks).map(([id, j]) => (
          <button key={id} type="button" data-plugged={j.plugged} onClick={() => onJack(id)}>{id}</button>
        ))}
      </div>
    ),
    exportState: () => ({ app: 'cl5-demo-learning', value: api.value }),
    exportFile: () => JSON.stringify({ app: 'cl5-demo-learning', value: api.value }),
    factoryState: () => ({ app: 'cl5-demo-learning', value: 0 }),
    parseFile: (text: string) => {
      try {
        const d = JSON.parse(text)
        return d.app === 'cl5-demo-learning' ? { ok: true, state: d } : { ok: false, error: 'Not a CL5 Demo Learning file.' }
      } catch {
        return { ok: false, error: 'Not a valid file.' }
      }
    },
    resetState: () => { api.value = 0 },
    importState: (d: unknown) => {
      api.imported.push(d)
      const v = (d as { value?: unknown } | undefined)?.value
      api.value = typeof v === 'number' ? v : 0
      return typeof v === 'number'
    },
    onStateChange: (cb: () => void) => { listeners.add(cb); return () => listeners.delete(cb) },
    startAudio: () => { api.started++ },
    suspendAudio: () => { api.suspended++ },
    setIoDevices: (list: { unit: number; model: string }[]) => { api.network.push(list) },
    getHeadAmps: () => api.ha.map((h) => ({ ...h })),
    // as the real console: a head amp edit is a change of the console (its record is saved)
    setHeadAmpHpfHz: () => {},
    setHeadAmps: (ha: typeof api.ha) => {
      api.setHa++
      const differs = JSON.stringify(ha) !== JSON.stringify(api.ha)
      api.ha = ha
      if (differs) listeners.forEach((l) => l())
    },
    onHeadAmpChange: (cb: () => void) => { api.haSubs.add(cb); return () => api.haSubs.delete(cb) },
    setOtherConsole: (o: unknown) => { api.other.push(o) },
    setExtraConsole: (o: unknown) => { api.extra.push(o) },
    takeHeadAmps: (state: unknown) => { api.took.push(state) },
    // the console's head amps in the other console's record: here one number
    shareHeadAmps: (state: unknown) => {
      const s = state as { gain?: number } | undefined
      return !s || s.gain === api.ha[0].gain ? s : { ...s, gain: api.ha[0].gain }
    },
    onIdentify: (cb: (unit: number) => void) => { api.identify = cb; return () => { api.identify = null } },
    setStartup: (m: string) => { api.startup.push(m) },
    convertStartup: (m: string) => { api.converted.push(m) },
    // CL Editor's .CLF: none in these tests
    isClf: () => false,
    clfToState: () => null,
    stateToClf: async () => null,
  }
  return { api, mod }
})
vi.mock('@audiovibe/cl5', () => fake.mod)
// AudioHost sesi yalnız AudioContext olan tarayıcıda başlatır; jsdom'da yok.
vi.hoisted(() => { (globalThis as { AudioContext?: unknown }).AudioContext ??= class {} })
vi.mock('@audiovibe/engine', async (orig) => ({ ...(await orig<object>()), startEngine: async () => {} }))

// The device panels load together on first use; on a busy CI machine that takes longer than findBy's 5 s.
beforeAll(async () => { await import('./deviceViews') }, 60_000)

beforeEach(() => {
  fake.api.value = 0
  fake.api.imported = []
  fake.api.started = 0
  fake.api.suspended = 0
  fake.api.ha = Array.from({ length: 32 }, () => ({ gain: 20, phantom: false, hpf: false }))
  fake.api.setHa = 0
  fake.api.network = []
  fake.api.other = []
  fake.api.extra = []
  fake.api.took = []
  fake.api.startup = []
  fake.api.converted = []
})

it('every switched-on Rio of the project is on the CL5\'s network with its UNIT ID', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.network.at(-1)).toEqual([{ unit: 1, model: 'Rio3224-D2' }, { unit: 2, model: 'Rio3224-D3' }]))
  // switched off on its own panel: it leaves the network
  act(() => app.store.getState().update(id, (w) => ({ ...w, deviceState: { ...w.deviceState, 'rio3224d3-1': { ...(w.deviceState?.['rio3224d3-1'] as object), power: false } } })))
  await waitFor(() => expect(fake.api.network.at(-1)).toEqual([{ unit: 1, model: 'Rio3224-D2' }]))
})

const FESTIVAL = 'Festival B sahnesi'
const stateOf = (app: Awaited<ReturnType<typeof renderApp>>, id: string, dev: string) =>
  app.store.getState().workspaces.find((w) => w.id === id)?.deviceState?.[dev]

it('CL5 tab shows the console in a fitted frame and starts the sound', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, FESTIVAL)}?tab=cl5-1`)
  expect(await screen.findByTestId('cl5-console')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tam ekran' })).toBeInTheDocument()
  expect(fake.api.started).toBe(1)
})

it('the flip button turns the CL5 round: OMNI IN/OUT on the rear take cables; the side is kept per tab', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await app.user.click(screen.getByRole('button', { name: 'Arka panel' }))
  const rear = await screen.findByTestId('cl5-rear')
  expect(screen.queryByTestId('cl5-console')).toBeNull()
  await app.user.click(within(rear).getByRole('button', { name: 'OMNIOUT1' }))
  const menu = screen.getByRole('complementary', { name: 'Kablo' })
  expect(within(menu).getByText(/OMNI OUT 1/)).toBeInTheDocument()
  // another tab and back: still the rear
  await app.router.navigate(`/w/${id}?tab=cl5-2`)
  await screen.findByTestId('cl5-console')
  expect(screen.getByRole('button', { name: 'Arka panel' })).toBeInTheDocument()
  // cl5-1 of another project is another console: it opens at its front
  await app.router.navigate(`/w/${idOf(app, 'Cumartesi provası')}?tab=cl5-1`)
  await screen.findByRole('heading', { name: 'Cumartesi provası' })
  await screen.findByTestId('cl5-console')
  expect(screen.getByRole('button', { name: 'Arka panel' })).toBeInTheDocument()
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByRole('heading', { name: FESTIVAL })
  expect(await screen.findByTestId('cl5-rear')).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Ön panel' }))
  expect(await screen.findByTestId('cl5-console')).toBeInTheDocument()
})

it('two CL5s keep their own settings when switching tabs', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  act(() => fake.api.change(11))
  await app.user.click(screen.getByRole('tab', { name: 'CL5 2' }))
  expect(stateOf(app, id, 'cl5-1')).toMatchObject({ app: 'cl5-demo-learning', value: 11 })
  expect(await screen.findByTestId('cl5-console')).toHaveTextContent('0')
  act(() => fake.api.change(22))
  await app.user.click(screen.getByRole('tab', { name: 'CL5 1' }))
  expect(stateOf(app, id, 'cl5-2')).toMatchObject({ app: 'cl5-demo-learning', value: 22 })
  expect(await screen.findByTestId('cl5-console')).toHaveTextContent('11')
})

it('changes are saved by themselves after a short while', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  act(() => fake.api.change(5))
  await waitFor(() => expect(stateOf(app, id, 'cl5-1')).toMatchObject({ app: 'cl5-demo-learning', value: 5 }), { timeout: 4000 })
})

it('opening and closing the tab without changes does not save the console; the sound goes on in other tabs and stops on leaving', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await app.user.click(screen.getByRole('tab', { name: 'Rio3224-D2 1' }))
  // only the Rio takes the console's head amps; the console's own record is not written
  expect(stateOf(app, id, 'cl5-1')).toBeUndefined()
  expect(fake.api.suspended).toBe(0)
  await act(() => app.router.navigate('/panel'))
  await waitFor(() => expect(fake.api.suspended).toBeGreaterThan(0))
})

it('the CL5 stays loaded while another tab is open: a change there is saved', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await app.user.click(screen.getByRole('tab', { name: 'Rio3224-D2 1' }))
  act(() => fake.api.change(9))
  await waitFor(() => expect(stateOf(app, id, 'cl5-1')).toMatchObject({ app: 'cl5-demo-learning', value: 9 }), { timeout: 4000 })
  expect(fake.api.started).toBe(1)
})

it('export menu: the CL5 file is ready to download', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/p/${idOf(app, FESTIVAL)}`)
  await app.user.click(await screen.findByRole('button', { name: 'Dışa aktar' }))
  expect(screen.getByRole('menuitem', { name: 'CL5 1 dosyasını dışa aktar' })).toBeEnabled()
})

it('import a CL5 file: a new project with that CL5, its source picked, opens', async () => {
  const app = await renderApp('/panel')
  const file = new File([JSON.stringify({ app: 'cl5-demo-learning', version: 1, value: 42 })], 'Kulüp sahnesi.json', { type: 'application/json' })
  await app.user.upload(screen.getByLabelText('Mikser dosyasını içe aktar'), file)
  await app.user.click(within(await screen.findByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('button', { name: 'Cihazları aç →' }))
  expect(await screen.findByTestId('cl5-console')).toHaveTextContent('42')
  const ws = app.store.getState().workspaces.find((w) => w.name === 'Kulüp sahnesi')!
  expect(ws.devices.map((d) => d.type)).toEqual(['cl5'])
  expect(ws.deviceState?.['cl5-1']).toMatchObject({ value: 42 })
})

it('import a foreign file as a mixer file shows an error', async () => {
  const app = await renderApp('/panel')
  await app.user.upload(screen.getByLabelText('Mikser dosyasını içe aktar'), new File(['{"app":"x"}'], 'x.json'))
  expect(await screen.findByText('Bu dosya desteklenen bir mikser dosyası değil.')).toBeInTheDocument()
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).queryByText('x')).toBeNull()
})

it('the CL5 and its Rio3224-D2 keep the same head amps, both ways, without a loop', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  const rio = () => stateOf(app, id, 'rio3224d2-1') as { ha: { gain: number; phantom: boolean }[] } | undefined
  // on load the console sets its Rio
  await waitFor(() => expect(rio()?.ha[0].gain).toBe(20))
  expect(fake.api.setHa).toBe(0)
  // the console changes: the Rio follows
  act(() => {
    fake.api.ha = fake.api.ha.map((h, i) => (i === 3 ? { ...h, gain: 44 } : h))
    fake.api.haSubs.forEach((cb) => cb())
  })
  expect(rio()?.ha[3].gain).toBe(44)
  expect(fake.api.setHa).toBe(0)
  // the Rio's own panel changes: the console follows
  const { setDeviceState } = await import('../../domain/workspace')
  act(() => app.store.getState().update(id, (w) => setDeviceState(w, 'rio3224d2-1', { ...rio(), ha: rio()!.ha.map((h, i) => (i === 5 ? { ...h, phantom: true } : h)) })))
  await waitFor(() => expect(fake.api.ha[5].phantom).toBe(true))
  expect(fake.api.setHa).toBe(1)
})

it('the Rio switched off and on again (REFRESH: factory head amps) takes the console\'s settings back', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d2-1`)
  await waitFor(() => expect((stateOf(app, id, 'rio3224d2-1') as { ha: { gain: number }[] } | undefined)?.ha[0].gain).toBe(20))
  // a click on a missing switch would pass silently
  await waitFor(() => expect(document.querySelector('[data-control="power"]')).not.toBeNull())
  await app.user.click(document.querySelector('[data-control="power"]')!)
  expect((stateOf(app, id, 'rio3224d2-1') as { power: boolean }).power).toBe(false)
  await app.user.click(document.querySelector('[data-control="power"]')!)
  await waitFor(() => expect((stateOf(app, id, 'rio3224d2-1') as { ha: { gain: number }[] }).ha.every((h) => h.gain === 20)).toBe(true))
  expect(fake.api.setHa).toBe(0)
  expect(fake.api.ha[0].gain).toBe(20)
})

it('two CL5s: FOH and MON on their tabs; the one not on screen sounds from its saved state', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  act(() => app.store.getState().update(id, (w) => toggleSource(w, 'builtin')))
  await app.router.navigate(`/w/${id}?tab=cl5-2`)
  await screen.findByTestId('cl5-console')
  expect(screen.getByRole('tab', { name: 'CL5 1' })).toHaveTextContent('FOH')
  expect(screen.getByRole('tab', { name: 'CL5 2' })).toHaveTextContent('MON')
  // the monitor console is on screen; FOH runs beside it (and keeps the Rio outputs both patch), at first a factory console, on PHONES silent
  await waitFor(() => expect(fake.api.other.at(-1)).toEqual({ id: 'cl5-1', state: { app: 'cl5-demo-learning', value: 0 }, hear: 'phones', listeners: [], foh: true }))
  const bar = screen.getByRole('region', { name: 'Hazır kayıtlar' })
  expect(within(bar).getByRole('button', { name: 'FOH' })).toHaveAttribute('aria-pressed', 'true')
  await app.user.click(within(bar).getByRole('button', { name: 'MON' }))
  expect(within(bar).getByRole('button', { name: 'MON' })).toHaveAttribute('aria-pressed', 'true')
  await waitFor(() => expect(fake.api.other.at(-1)).toEqual({ id: 'cl5-1', state: { app: 'cl5-demo-learning', value: 0 }, hear: 'stage', listeners: [], foh: true }))
  // FOH's settings follow it when the monitor tab is left
  act(() => fake.api.change(7))
  await app.user.click(screen.getByRole('tab', { name: 'CL5 1' }))
  await waitFor(() => expect(fake.api.other.at(-1)).toMatchObject({ state: { app: 'cl5-demo-learning', value: 7 }, hear: 'phones', foh: false }))
})

it('a Rio3224-D2 added while the CL5 plays joins its network with the console\'s head amps (REMOTE HA WITH RECALL), not its own factory ones', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect((stateOf(app, id, 'rio3224d2-1') as { ha: { gain: number }[] } | undefined)?.ha[0].gain).toBe(20))
  const { addDevice } = await import('../../domain/workspace')
  act(() => app.store.getState().update(id, (w) => {
    const r = addDevice(w, 'rio3224d2')
    return r.ok ? r.ws : w
  }))
  await waitFor(() => expect((stateOf(app, id, 'rio3224d2-2') as { ha?: { gain: number }[] } | undefined)?.ha?.[0].gain).toBe(20))
  expect(fake.api.ha[0].gain).toBe(20)
  expect(fake.api.setHa).toBe(0)
})

it('my sounds: each channel gets a starting gain by its own peak on the Rio input it is plugged into, once', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const { addUploads } = await import('../../domain/workspace')
  const { startGain } = await import('../../domain/uploads')
  act(() => app.store.getState().update(id, (w) => addUploads(toggleSource(w, 'upload'), [
    { id: 'u1', name: 'Kick', seconds: 10, sounding: 10, peak: -6 },
    { id: 'u2', name: 'Vox', seconds: 10, sounding: 10, peak: -30 },
  ])))
  const ws = () => app.store.getState().workspaces.find((w) => w.id === id)!
  const plugged = ws().cables.filter((c) => c.from.startsWith('upload:')).map((c) => c.to)
  expect(plugged).toEqual(['rio3224d2-1:IN1', 'rio3224d2-1:IN2'])
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.ha.slice(0, 3).map((h) => h.gain)).toEqual([startGain(-6), startGain(-30), 20]))
  expect(ws().uploads?.map((c) => c.gainAt)).toEqual([['Y1.1'], ['Y1.2']])
  // the user turns it down: it stays
  const set = fake.api.setHa
  act(() => app.store.getState().update(id, (w) => ({ ...w, notes: 'x' })))
  expect(fake.api.setHa).toBe(set)
})

it('my sounds: the starting gains set as the console opens are saved with it, so a project opened again keeps them', async () => {
  // Mert, 10 Aralık 2026: on the next visit the console opened at factory gains, the starting gains
  // counted as given: the Rio's inputs stayed almost silent
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const { addUploads } = await import('../../domain/workspace')
  act(() => app.store.getState().update(id, (w) => addUploads(toggleSource(w, 'upload'), [{ id: 'u1', name: 'Kick', seconds: 10, sounding: 10, peak: -6 }])))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.setHa).toBeGreaterThan(0))
  await act(() => app.router.navigate('/panel'))
  await waitFor(() => expect(fake.api.suspended).toBeGreaterThan(0))
  expect(stateOf(app, id, 'cl5-1')).toBeDefined()
})

it('the mixer opens with the site\'s line check only with the site\'s sounds; otherwise factory, and a source change while open renames', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const src = () => app.store.getState().workspaces.find((w) => w.id === id)!.sources
  if (src().includes('builtin')) act(() => app.store.getState().update(id, (w) => toggleSource(w, 'builtin')))
  act(() => app.store.getState().update(id, (w) => toggleSource(w, 'upload')))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.startup.at(-1)).toBe('plain'))
  act(() => app.store.getState().update(id, (w) => toggleSource(w, 'builtin')))
  await waitFor(() => expect(fake.api.converted).toEqual(['lineCheck']))
})

it('a CL5 saved with the site\'s sounds is converted once when it opens with another source', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  act(() => app.store.getState().update(id, (w) => {
    const plain = toggleSource(w.sources.includes('builtin') ? toggleSource(w, 'builtin') : w, 'upload')
    return { ...plain, deviceState: { ...plain.deviceState, 'cl5-1': { app: 'cl5-demo-learning', value: 3 } } }
  }))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.converted).toEqual(['plain']))
  act(() => fake.api.change(7))
  await app.router.navigate('/panel')
  await waitFor(() => expect(stateOf(app, id, 'cl5-1')).toMatchObject({ value: 7, startup: 'plain' }))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.imported).toHaveLength(2))
  expect(fake.api.converted).toEqual(['plain'])
})

it('two CL5s on one Rio: the head amps taken from one last used with the DAW are converted for the site\'s sounds', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  act(() => app.store.getState().update(id, (w) => {
    const site = w.sources.includes('builtin') ? w : toggleSource(w, 'builtin')
    return { ...site, deviceState: { ...site.deviceState, 'cl5-1': { app: 'cl5-demo-learning', value: 3, startup: 'plain' }, 'cl5-2': { app: 'cl5-demo-learning', value: 4 } } }
  }))
  await app.router.navigate(`/w/${id}?tab=cl5-2`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.converted).toEqual(['lineCheck']))
})

it('two Rios with one UNIT ID: the CL5 hears of both (CONFLICT / DUPLICATE), the first one is the one it uses', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(stateOf(app, id, 'rio3224d3-1')).toBeDefined())
  act(() => app.store.getState().update(id, (w) => {
    const s = w.deviceState?.['rio3224d3-1'] as { setup: object }
    return { ...w, deviceState: { ...w.deviceState, 'rio3224d3-1': { ...s, setup: { ...s.setup, unitId: 1 } } } }
  }))
  await waitFor(() => expect(fake.api.network.at(-1)).toEqual([{ unit: 1, model: 'Rio3224-D2' }, { unit: 1, model: 'Rio3224-D3' }]))
})

it('the CL5 identifies a Rio: all its LEDs blink for a while, on its own tab only', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.identify).not.toBeNull())
  act(() => fake.api.identify!(1))
  await app.router.navigate(`/w/${id}?tab=rio3224d2-1`)
  const leds = () => [...document.querySelectorAll('.rio-led')].map((e) => e.getAttribute('data-on'))
  await waitFor(() => expect(leds().length).toBeGreaterThan(30))
  await waitFor(() => expect(leds()).not.toContain('false'))
  await waitFor(() => expect(leds()).not.toContain('true'))
  await app.router.navigate(`/w/${id}?tab=rio3224d3-1`)
  await waitFor(() => expect(leds().length).toBeGreaterThan(30))
  expect(leds()).toContain('false')
})

it('two CL5s on one Rio: a gain set on one is the other one\'s too; the monitor console takes the FOH\'s when it opens', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const foh = { app: 'cl5-demo-learning', value: 3, gain: 5 }
  act(() => app.store.getState().update(id, (w) => ({ ...w, deviceState: { ...w.deviceState, 'cl5-1': foh, 'cl5-2': { ...foh, value: 4 } } })))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.started).toBe(1))
  expect(fake.api.took).toEqual([]) // the FOH keeps its own
  fake.api.ha = fake.api.ha.map((h, i) => (i === 0 ? { ...h, gain: 33 } : h))
  act(() => fake.api.change(5))
  await app.user.click(screen.getByRole('tab', { name: 'CL5 2' }))
  await waitFor(() => expect(stateOf(app, id, 'cl5-2')).toMatchObject({ gain: 33 }))
  await waitFor(() => expect(fake.api.took).toHaveLength(1))
  expect(fake.api.took[0]).toMatchObject({ value: 5 })
})

it('three CL5s: REC on the third tab; the picked PHONES sounds, on the stage all three do', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const { addDevice, connect } = await import('../../domain/workspace')
  act(() => app.store.getState().update(id, (w) => {
    const r = addDevice(toggleSource(w, 'builtin'), 'cl5')
    if (!r.ok) throw new Error()
    const at = (n: number) => ({ app: 'cl5-demo-learning', value: n, gain: 5 })
    return { ...r.ws, deviceState: { ...r.ws.deviceState, 'cl5-1': at(1), 'cl5-2': at(2), 'cl5-3': at(3) } }
  }))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  expect(screen.getByRole('tab', { name: 'CL5 3' })).toHaveTextContent('REC')
  await waitFor(() => expect(fake.api.other.at(-1)).toMatchObject({ state: { value: 2 }, hear: 'stage', foh: false, seat: 2 }))
  await app.user.click(within(screen.getByRole('region', { name: 'Hazır kayıtlar' })).getByRole('button', { name: 'REC' }))
  await waitFor(() => expect(fake.api.other.at(-1)).toMatchObject({ state: { value: 3 }, hear: 'phones', foh: false, seat: 3 }))
  expect(fake.api.extra.filter(Boolean)).toEqual([])
  // on the stage: a wedge on a Rio output any of them may drive
  act(() => app.store.getState().update(id, (w) => {
    let x = w
    for (const t of ['wedge']) { const r = addDevice(x, t); if (r.ok) x = r.ws }
    const wedge = x.devices.filter((d) => d.type === 'wedge').at(-1)!
    const c = connect(x, 'cl5-2:OMNIOUT1', `${wedge.id}:IN`)
    if (!c.ok) throw new Error(c.error)
    return { ...c.ws, listen: { hear: 'stage', on: [wedge.id], side: {} } }
  }))
  await waitFor(() => expect(fake.api.other.at(-1)).toMatchObject({ state: { value: 2 }, hear: 'stage', foh: false }))
  expect(fake.api.extra.filter(Boolean)).toEqual([]) // the wedge hangs on the monitor console alone
  await app.user.click(screen.getByRole('tab', { name: 'CL5 3' }))
  await waitFor(() => expect(fake.api.other.at(-1)).toMatchObject({ state: { value: 1 }, foh: true }))
  await waitFor(() => expect(fake.api.extra.at(-1)).toMatchObject({ state: { value: 2 }, hear: 'stage', foh: true }))
})

it('three CL5s on one Rio: a gain set on one is both others\' too', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  const { addDevice } = await import('../../domain/workspace')
  const foh = { app: 'cl5-demo-learning', value: 3, gain: 5 }
  act(() => app.store.getState().update(id, (w) => {
    const r = addDevice(w, 'cl5')
    if (!r.ok) throw new Error()
    return { ...r.ws, deviceState: { ...r.ws.deviceState, 'cl5-1': foh, 'cl5-2': foh, 'cl5-3': foh } }
  }))
  await app.router.navigate(`/w/${id}?tab=cl5-1`)
  await screen.findByTestId('cl5-console')
  await waitFor(() => expect(fake.api.started).toBe(1))
  fake.api.ha = fake.api.ha.map((h, i) => (i === 0 ? { ...h, gain: 33 } : h))
  act(() => fake.api.change(5))
  await app.user.click(screen.getByRole('tab', { name: 'CL5 2' }))
  await waitFor(() => expect(stateOf(app, id, 'cl5-3')).toMatchObject({ gain: 33 }))
  expect(stateOf(app, id, 'cl5-2')).toMatchObject({ gain: 33 })
})

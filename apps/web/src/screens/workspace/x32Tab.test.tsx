import { act, screen, waitFor, within } from '@testing-library/react'
import { addDevice, removeDevice, toggleSource, type Workspace } from '../../domain/workspace'
import { idOf, renderApp, type App } from '../../test/renderApp'

const NAME = 'Cumartesi provası'

// With a CL5 beside the X32, AudioHost loads the CL5 module lazily; loaded up front, it never lands after the tests end.
beforeAll(async () => { await import('@audiovibe/cl5') }, 60_000)

/** The project with its mixers swapped for one X32. */
function withX32(app: App): string {
  const id = idOf(app, NAME)
  act(() => app.store.getState().update(id, (w) => {
    let ws: Workspace = w
    for (const d of w.devices.filter((x) => x.type === 'cl5')) ws = removeDevice(ws, d.id)
    const r = addDevice(ws, 'x32')
    if (!r.ok) throw new Error(r.error)
    return r.ws
  }))
  return id
}
const stateOf = (app: App, id: string) => app.store.getState().workspaces.find((w) => w.id === id)?.deviceState?.['x32-1'] as { strips: { mute: boolean }[] } | undefined

it('the X32 tab shows the console; a change on it is saved to the project', async () => {
  const app = await renderApp('/panel')
  const id = withX32(app)
  await app.router.navigate(`/w/${id}?tab=x32-1`)
  const mute = await screen.findByRole('button', { name: 'MUTE 01' })
  expect(stateOf(app, id)).toBeUndefined()
  await app.user.click(mute)
  await waitFor(() => expect(stateOf(app, id)?.strips[0].mute).toBe(true), { timeout: 3000 })
})

it('the X32 rear takes the cables: IN 1 shows the source plugged into it', async () => {
  const app = await renderApp('/panel')
  const id = withX32(app)
  await app.router.navigate(`/w/${id}?tab=x32-1`)
  await screen.findByRole('button', { name: 'MUTE 01' })
  await app.user.click(screen.getByRole('button', { name: 'Arka panel' }))
  await app.user.click(await screen.findByRole('button', { name: 'OUT 15' }))
  const menu = screen.getByRole('complementary', { name: 'Kablo' })
  expect(within(menu).getByText(/OUT 15/)).toBeInTheDocument()
})

// Mert, 11 Aralık 2026: CL5 FOH + X32 monitör birlikte çalmaz; açılan mikser çalar, FOH / MON onu gösterir ve değiştirir.
it('CL5 FOH and X32 monitor: the open console is the PHONES heard; FOH on the bar brings the CL5 back', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, NAME)
  act(() => app.store.getState().update(id, (w) => {
    const r = addDevice(toggleSource(w, 'builtin'), 'x32')
    if (!r.ok) throw new Error(r.error)
    return r.ws
  }))
  // the source reaches both consoles: a splitter was added between the source, the Rio and the X32
  const ws = () => app.store.getState().workspaces.find((w) => w.id === id)!
  expect(ws().devices.map((d) => d.type)).toContain('splitter32')
  await app.router.navigate(`/w/${id}?tab=x32-1`)
  await screen.findByRole('button', { name: 'MUTE 01' })
  const bar = screen.getByRole('region', { name: 'Sitenin sesleri' })
  await waitFor(() => expect(within(bar).getByRole('button', { name: 'Monitör' })).toHaveAttribute('aria-pressed', 'true'))
  await app.user.click(within(bar).getByRole('button', { name: 'FOH' }))
  await waitFor(() => expect(app.router.state.location.search).toContain('tab=cl5-1'))
  expect(within(bar).getByRole('button', { name: 'FOH' })).toHaveAttribute('aria-pressed', 'true')
})

it('CL5 with a Rio and an X32: the splitter cannot be taken out', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, NAME)
  act(() => app.store.getState().update(id, (w) => {
    const r = addDevice(w, 'x32')
    if (!r.ok) throw new Error(r.error)
    return r.ws
  }))
  await app.router.navigate(`/w/${id}?tab=splitter-1`)
  expect(await screen.findByText('X32 ile gerekli')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Analog splitter 32 1/ })).toBeDisabled()
})

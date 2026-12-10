import { act, screen, waitFor, within } from '@testing-library/react'
import { addDevice, removeDevice, type Workspace } from '../../domain/workspace'
import { idOf, renderApp, type App } from '../../test/renderApp'

const NAME = 'Cumartesi provası'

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
  const app = await renderApp('/')
  const id = withX32(app)
  await app.router.navigate(`/w/${id}?tab=x32-1`)
  const mute = await screen.findByRole('button', { name: 'MUTE 01' })
  expect(stateOf(app, id)).toBeUndefined()
  await app.user.click(mute)
  await waitFor(() => expect(stateOf(app, id)?.strips[0].mute).toBe(true), { timeout: 3000 })
})

it('the X32 rear takes the cables: IN 1 shows the source plugged into it', async () => {
  const app = await renderApp('/')
  const id = withX32(app)
  await app.router.navigate(`/w/${id}?tab=x32-1`)
  await screen.findByRole('button', { name: 'MUTE 01' })
  await app.user.click(screen.getByRole('button', { name: 'Arka panel' }))
  await app.user.click(await screen.findByRole('button', { name: 'OUT 15' }))
  const menu = screen.getByRole('complementary', { name: 'Kablo' })
  expect(within(menu).getByText(/OUT 15/)).toBeInTheDocument()
})

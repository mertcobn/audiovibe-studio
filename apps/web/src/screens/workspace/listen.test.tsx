import { listening, transport } from '@audiovibe/engine'
import { screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
const wsOf = (app: Awaited<ReturnType<typeof renderApp>>, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

it('the player bar is there only with the site\'s sounds', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Hazır kayıtlar' })
  expect(within(bar).getByRole('button', { name: 'Duraklat' })).toBeInTheDocument()
  expect(within(bar).getByRole('button', { name: 'Kulaklık' })).toHaveAttribute('aria-pressed', 'true')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  expect(screen.queryByRole('region', { name: 'Hazır kayıtlar' })).toBeNull()
})

it('Sahne: the speakers listened to; a wedge listened to: the engine hears the Rio OUT it is plugged into', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=stage`)
  const bar = await screen.findByRole('region', { name: 'Hazır kayıtlar' })
  await app.user.click(within(bar).getByRole('button', { name: 'Sahne' }))
  expect(wsOf(app, CONCERT).listen?.hear).toBe('stage')
  expect(listening.getState().hear).toBe('stage')
  // the PA hangs on the second Rio (UNIT ID 2): every Rio on the network is heard
  expect(listening.getState().listeners).toEqual(expect.arrayContaining([
    { place: 'L', sub: false, inputs: ['Y2.OUT1'] },
    { place: 'R', sub: false, inputs: ['Y2.OUT2'] },
  ]))
  const listen = await screen.findByRole('button', { name: 'Wedge 1 dinle' })
  expect(listen).toHaveAttribute('aria-pressed', 'false')
  await app.user.click(listen)
  expect(screen.getByRole('button', { name: 'Wedge 1 dinle' })).toHaveAttribute('aria-pressed', 'true')
  expect(listening.getState().listeners).toContainEqual({ place: 'C', sub: false, inputs: ['Y1.OUT5'] })
})

// opening two projects one after the other: on a busy CI machine this takes longer than 5 s
it('each project keeps its own place in the song: a new project starts at 0:00', { timeout: 30_000 }, async () => {
  const app = await renderApp('/panel')
  // opening the project puts the song at 0:00; on a slow machine that lands after the bar is there, so it is waited for
  transport.setState({ position: 7 })
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Hazır kayıtlar' })
  await waitFor(() => expect(transport.getState().position).toBe(0))
  transport.setState({ duration: 300, position: 90 })
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  await waitFor(() => expect(transport.getState().position).toBe(0))
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Hazır kayıtlar' })
  await waitFor(() => expect(transport.getState().position).toBe(90))
})

it('the position bar works from the keyboard: arrows 10 s, Home and End', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Hazır kayıtlar' })
  transport.setState({ status: 'ready', duration: 300, position: 90 })
  const slider = await within(bar).findByRole('slider', { name: /Konum|konum/ })
  await waitFor(() => expect(slider).toHaveAttribute('tabindex', '0'))
  // opening the project puts the song back at 0:00 (previous test); on a slow machine that can land after
  // the line above, so the position is set again once the bar is ready
  transport.setState({ status: 'ready', duration: 300, position: 90 })
  await waitFor(() => expect(transport.getState().position).toBe(90))
  slider.focus()
  await app.user.keyboard('{ArrowRight}')
  expect(transport.getState().position).toBe(100)
  await app.user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(transport.getState().position).toBe(80)
  await app.user.keyboard('{End}')
  expect(transport.getState().position).toBe(300)
  await app.user.keyboard('{Home}')
  expect(transport.getState().position).toBe(0)
})

it('DAW: the bar has no player buttons, shows the plugin status and keeps Dinle (13 Dec 2026)', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, CONCERT)
  app.store.getState().update(id, (w) => ({ ...w, sources: ['daw'] }))
  await app.router.navigate(`/w/${id}?tab=stage`)
  const bar = await screen.findByRole('region', { name: 'DAW' })
  expect(within(bar).queryByRole('button', { name: /Oynat|Duraklat|Başa al/ })).toBeNull()
  expect(within(bar).queryByRole('slider')).toBeNull()
  expect(within(bar).getByText('Kapalı')).toBeInTheDocument()
  await app.user.click(within(bar).getByRole('button', { name: 'Sahne' }))
  expect(wsOf(app, CONCERT).listen?.hear).toBe('stage')
})

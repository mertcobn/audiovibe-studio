import { listening, transport } from '@audiovibe/engine'
import { screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
const wsOf = (app: Awaited<ReturnType<typeof renderApp>>, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

it('the player bar is there only with the site\'s sounds', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  expect(within(bar).getByRole('button', { name: 'Duraklat' })).toBeInTheDocument()
  expect(within(bar).getByRole('button', { name: 'Kulaklık' })).toHaveAttribute('aria-pressed', 'true')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  expect(screen.queryByRole('region', { name: 'Sitenin sesleri' })).toBeNull()
})

it('Dinle: Sahne, and a wedge listened to: the engine hears the Rio OUT it is plugged into', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  await app.user.click(within(bar).getByRole('button', { name: 'Sahne' }))
  expect(wsOf(app, CONCERT).listen?.hear).toBe('stage')
  expect(listening.getState().hear).toBe('stage')
  // the PA hangs on the second Rio (UNIT ID 2): every Rio on the network is heard
  expect(listening.getState().listeners).toEqual([
    { place: 'L', sub: false, inputs: ['Y2.OUT1'] },
    { place: 'R', sub: false, inputs: ['Y2.OUT2'] },
  ])
  const listen = screen.getByRole('button', { name: 'Dinle' })
  expect(listen).toHaveAttribute('aria-pressed', 'false')
  await app.user.click(listen)
  expect(listen).toHaveAttribute('aria-pressed', 'true')
  expect(listening.getState().listeners).toContainEqual({ place: 'C', sub: false, inputs: ['Y1.OUT5'] })
})

it('a PA can be moved to the centre or the other side', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=pa-1`)
  const side = await screen.findByRole('group', { name: 'Yer' })
  expect(within(side).getByRole('button', { name: 'L' })).toHaveAttribute('aria-pressed', 'true')
  await app.user.click(within(side).getByRole('button', { name: 'C' }))
  expect(wsOf(app, CONCERT).listen?.side).toEqual({ 'pa-1': 'C' })
})

it('each project keeps its own place in the song: a new project starts at 0:00', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Sitenin sesleri' })
  transport.setState({ duration: 300, position: 90 })
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  await waitFor(() => expect(transport.getState().position).toBe(0))
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Sitenin sesleri' })
  await waitFor(() => expect(transport.getState().position).toBe(90))
})

it('the position bar works from the keyboard: arrows 10 s, Home and End', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  transport.setState({ status: 'ready', duration: 300, position: 90 })
  const slider = await within(bar).findByRole('slider', { name: /Konum|konum/ })
  await waitFor(() => expect(slider).toHaveAttribute('tabindex', '0'))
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

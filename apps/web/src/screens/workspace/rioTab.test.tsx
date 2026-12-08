import { screen } from '@testing-library/react'
import { RIO3224D_CANVAS } from '@audiovibe/rio3224d'
import { deviceType } from '../../domain/catalog'
import { idOf, renderApp } from '../../test/renderApp'

const REHEARSAL = 'Cumartesi provası'
const cablesOf = (app: Awaited<ReturnType<typeof renderApp>>, id: string) =>
  app.store.getState().workspaces.find((w) => w.id === id)!.cables

it('the catalog frame is the Rio3224-D canvas', () => {
  expect(deviceType('rio3224d').view).toEqual(RIO3224D_CANVAS)
})

it('Rio3224-D tab shows the Rio itself in a fitted frame', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  expect(await screen.findByRole('img', { name: 'Rio3224-D 1 · Rio3224-D' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tam ekran' })).toBeInTheDocument()
  expect(screen.queryByTestId('device-view')).not.toBeInTheDocument()
})

it('click a Rio jack, pick a target: the cable is plugged, then pulled out', async () => {
  const app = await renderApp('/')
  const id = idOf(app, REHEARSAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d-1`)
  await app.user.click(await screen.findByLabelText('OUTPUT 3'))
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 L' }))
  expect(cablesOf(app, id)).toContainEqual({ from: 'rio3224d-1:OUT3', to: 'iem-1:L' })
  expect(screen.getByText('→ IEM 1 L')).toBeInTheDocument()
  expect(document.querySelector('[data-jack="OUT3"]')?.getAttribute('data-selected')).toBe('true')

  await app.user.click(screen.getByRole('button', { name: 'Kabloyu çıkar' }))
  expect(cablesOf(app, id)).not.toContainEqual({ from: 'rio3224d-1:OUT3', to: 'iem-1:L' })
})

it('the jack menu closes with its close button, Escape and a second click', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  const jack = await screen.findByLabelText('INPUT 1')
  await app.user.click(jack)
  expect(screen.getByText('Rio3224-D 1 IN 1')).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Kapat' }))
  expect(screen.queryByText('Rio3224-D 1 IN 1')).not.toBeInTheDocument()
  await app.user.click(jack)
  await app.user.keyboard('{Escape}')
  expect(screen.queryByText('Rio3224-D 1 IN 1')).not.toBeInTheDocument()
  await app.user.click(jack)
  await app.user.click(jack)
  expect(screen.queryByText('Rio3224-D 1 IN 1')).not.toBeInTheDocument()
})

it('AES/EBU outputs take no cable', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  await app.user.click(await screen.findByLabelText('AES/EBU 17-18'))
  expect(screen.queryByRole('button', { name: 'Kabloyu çıkar' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Kapat' })).not.toBeInTheDocument()
})

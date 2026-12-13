import { screen, within } from '@testing-library/react'
import { RIO3224D_CANVAS } from '@audiovibe/rio3224d'
import { RIO3224D2_CANVAS } from '@audiovibe/rio3224d2'
import { deviceType } from '../../domain/catalog'
import { toggleSource } from '../../domain/workspace'
import { idOf, renderApp } from '../../test/renderApp'

const REHEARSAL = 'Cumartesi provası'
const cablesOf = (app: Awaited<ReturnType<typeof renderApp>>, id: string) =>
  app.store.getState().workspaces.find((w) => w.id === id)!.cables

it('the catalog frame is the Rio3224-D canvas', () => {
  expect(deviceType('rio3224d').view).toEqual(RIO3224D_CANVAS)
})

it('Rio3224-D tab shows the Rio itself in a fitted frame', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  expect(await screen.findByRole('img', { name: 'Rio3224-D 1 · Rio3224-D' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tam ekran' })).toBeInTheDocument()
  expect(screen.queryByTestId('device-view')).not.toBeInTheDocument()
})

it('the flip button shows the Rio\'s rear panel and back', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  await screen.findByRole('img', { name: 'Rio3224-D 1 · Rio3224-D' })
  await app.user.click(screen.getByRole('button', { name: 'Arka panel' }))
  expect(await screen.findByRole('img', { name: /rear/ })).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Ön panel' }))
  expect(await screen.findByRole('img', { name: 'Rio3224-D 1 · Rio3224-D' })).toBeInTheDocument()
})

it('click a Rio jack, pick a target: the cable is plugged, then pulled out', async () => {
  const app = await renderApp('/panel')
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
  const app = await renderApp('/panel')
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
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  await app.user.click(await screen.findByLabelText('AES/EBU 17-18'))
  expect(screen.queryByRole('button', { name: 'Kabloyu çıkar' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Kapat' })).not.toBeInTheDocument()
})

const FESTIVAL = 'Festival B sahnesi'
const d2State = (app: Awaited<ReturnType<typeof renderApp>>, id: string) =>
  app.store.getState().workspaces.find((w) => w.id === id)!.deviceState?.['rio3224d2-1'] as { master48v?: boolean } | undefined

it('the catalog frame is the Rio3224-D2 canvas', () => {
  expect(deviceType('rio3224d2').view).toEqual(RIO3224D2_CANVAS)
})

it('Rio3224-D2 tab shows the Rio itself; its jack menu plugs cables', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d2-1`)
  expect(await screen.findByRole('img', { name: 'Rio3224-D2 1 · Rio3224-D2' })).toBeInTheDocument()
  await app.user.click(screen.getByLabelText('INPUT 2'))
  await app.user.click(screen.getByRole('button', { name: 'Analog splitter 32 1 A 2' }))
  expect(cablesOf(app, id)).toContainEqual({ from: 'splitter-1:A2', to: 'rio3224d2-1:IN2' })
})

it('Rio3224-D2 settings are saved with the project and come back', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d2-1`)
  await screen.findByRole('img', { name: 'Rio3224-D2 1 · Rio3224-D2' })
  await app.user.click(document.querySelector('[data-control="master48v"]')!)
  expect(d2State(app, id)?.master48v).toBe(false)
  await app.user.click(screen.getByRole('tab', { name: 'CL5 1' }))
  await app.user.click(screen.getByRole('tab', { name: 'Rio3224-D2 1' }))
  await screen.findByRole('img', { name: 'Rio3224-D2 1 · Rio3224-D2' })
  await app.user.click(document.querySelector('[data-control="master48v"]')!)
  expect(d2State(app, id)?.master48v).toBe(true)
})

it('with the site\'s sounds chosen, the Rio\'s IN 1-26 are plugged and its menus follow the signal', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, REHEARSAL)
  app.store.getState().update(id, (w) => toggleSource(w, 'builtin'))
  await app.router.navigate(`/w/${id}?tab=rio3224d-1`)
  await app.user.click(await screen.findByLabelText('INPUT 1'))
  expect(screen.getByText('→ Sitenin sesleri 1 Kick In')).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Kabloyu çıkar' }))
  await app.user.click(screen.getByLabelText('INPUT 30'))
  const menu = screen.getByRole('complementary', { name: 'Kablo' })
  expect(within(menu).getByRole('button', { name: 'Sitenin sesleri 1 Kick In' })).toBeEnabled()
  expect(within(menu).getByRole('button', { name: 'Sitenin sesleri 2 Kick Out' })).toBeDisabled()
  expect(within(menu).queryByText('IEM 1')).toBeNull()
  await app.user.click(within(menu).getByRole('button', { name: 'Sitenin sesleri 1 Kick In' }))
  expect(cablesOf(app, id)).toContainEqual({ from: 'builtin:CH1', to: 'rio3224d-1:IN30' })

  await app.user.click(screen.getByLabelText('OUTPUT 3'))
  const out = screen.getByRole('complementary', { name: 'Kablo' })
  expect(within(out).getByText('IEM 1')).toBeInTheDocument()
  expect(within(out).queryByText('Sitenin sesleri')).toBeNull()
  expect(within(out).queryByText('CL5 1')).toBeNull()
})

it('a Rio OUT is never offered to another Rio', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, FESTIVAL)}?tab=rio3224d2-1`)
  await app.user.click(await screen.findByLabelText('OUTPUT 1'))
  expect(within(screen.getByRole('complementary', { name: 'Kablo' })).queryByText('Rio3224-D3 1')).toBeNull()
})

const d3State = (app: Awaited<ReturnType<typeof renderApp>>, id: string) =>
  app.store.getState().workspaces.find((w) => w.id === id)!.deviceState?.['rio3224d3-1'] as { power?: boolean } | undefined

it('Rio3224-D3 tab shows the Rio itself; its jack menu plugs cables and its settings are saved', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d3-1`)
  expect(await screen.findByRole('img', { name: 'Rio3224-D3 1 · Rio3224-D3' })).toBeInTheDocument()
  await app.user.click(screen.getByLabelText('INPUT 3'))
  await app.user.click(screen.getByRole('button', { name: 'Analog splitter 32 1 B 3' }))
  expect(cablesOf(app, id)).toContainEqual({ from: 'splitter-1:B3', to: 'rio3224d3-1:IN3' })
  await app.user.click(screen.getByRole('button', { name: 'Kapat' }))
  await app.user.click(document.querySelector('[data-control="power"]')!)
  expect(d3State(app, id)?.power).toBe(false)
})

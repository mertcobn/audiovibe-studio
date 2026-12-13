import { vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { idOf, renderApp } from '../test/renderApp'

const FESTIVAL = 'Festival B sahnesi'

it('sidebar import menu: project and mixer file', async () => {
  const app = await renderApp('/panel')
  await app.user.click(screen.getByRole('button', { name: 'İçe aktar' }))
  const menu = screen.getByRole('menu')
  expect(within(menu).getByRole('menuitem', { name: 'Projeyi içe aktar' })).toBeEnabled()
  expect(within(menu).getByRole('menuitem', { name: 'Mikser dosyasını içe aktar' })).toBeEnabled()
})

it('project export menu lists the project and one item per mixer by its name', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, FESTIVAL)
  app.store.getState().update(id, (w) => ({ ...w, devices: w.devices.map((d) => (d.id === 'cl5-2' ? { ...d, label: 'Monitör CL5' } : d)) }))
  await app.router.navigate(`/p/${id}`)
  await app.user.click(await screen.findByRole('button', { name: 'Dışa aktar' }))
  const items = within(screen.getByRole('menu')).getAllByRole('menuitem')
  expect(items.map((i) => i.getAttribute('aria-label') ?? i.textContent)).toEqual([
    'Projeyi dışa aktar',
    'CL5 1 dosyasını dışa aktar',
    'Monitör CL5 dosyasını dışa aktar',
  ])
  expect(items[0]).toBeEnabled()
  expect(items[1]).toBeEnabled()
  expect(items[2]).toBeEnabled()
})

it('Esc closes the menu', async () => {
  const app = await renderApp('/panel')
  await app.user.click(screen.getByRole('button', { name: 'İçe aktar' }))
  await app.user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
})

it('saved work export menu says Çalışmayı dışa aktar', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, 'Matrix denemesi')}`)
  await app.user.click(await screen.findByRole('button', { name: 'Dışa aktar' }))
  expect(screen.getByRole('menuitem', { name: 'Çalışmayı dışa aktar' })).toBeEnabled()
  expect(screen.getByRole('menuitem', { name: 'CL5 1 dosyasını dışa aktar' })).toBeEnabled()
})

it('an X32 scene file (.scn) opens a new project with that X32', async () => {
  const x32 = await import('@audiovibe/x32')
  const s = x32.createX32State()
  s.strips[0].name = 'Vocal'
  const app = await renderApp('/panel')
  const before = app.store.getState().workspaces.length
  const file = new File([x32.writeScn(s, 'Show')], 'Show.scn', { type: 'text/plain' })
  await app.user.upload(screen.getByLabelText('Mikser dosyasını içe aktar'), file)
  await vi.waitFor(() => expect(app.store.getState().workspaces.length).toBe(before + 1))
  const ws = app.store.getState().workspaces.find((w) => w.name === 'Show')!
  const dev = ws.devices.find((d) => d.type === 'x32')!
  const saved = ws.deviceState![dev.id] as { strips: { name: string }[] }
  expect(saved.strips[0].name).toBe('Vocal')
})

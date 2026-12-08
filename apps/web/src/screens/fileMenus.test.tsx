import { screen, within } from '@testing-library/react'
import { idOf, renderApp } from '../test/renderApp'

const FESTIVAL = 'Festival B sahnesi'

it('sidebar import menu: project import works, mixer file import is coming', async () => {
  const app = await renderApp('/')
  await app.user.click(screen.getByRole('button', { name: 'İçe aktar' }))
  const menu = screen.getByRole('menu')
  expect(within(menu).getByRole('menuitem', { name: 'Projeyi içe aktar' })).toBeEnabled()
  expect(within(menu).getByRole('menuitem', { name: /Mikser dosyasını içe aktar/ })).toBeDisabled()
  expect(within(menu).getByText('Yakında')).toBeInTheDocument()
})

it('project export menu lists the project and one item per mixer by its name', async () => {
  const app = await renderApp('/')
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
  expect(items[1]).toBeDisabled()
  expect(items[2]).toBeDisabled()
})

it('Esc closes the menu', async () => {
  const app = await renderApp('/')
  await app.user.click(screen.getByRole('button', { name: 'İçe aktar' }))
  await app.user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
})

it('saved work export menu says Çalışmayı dışa aktar', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, 'Matrix denemesi')}`)
  await app.user.click(await screen.findByRole('button', { name: 'Dışa aktar' }))
  expect(screen.getByRole('menuitem', { name: 'Çalışmayı dışa aktar' })).toBeEnabled()
  expect(screen.getByRole('menuitem', { name: 'CL5 1 dosyasını dışa aktar' })).toBeDisabled()
})

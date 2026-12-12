import { screen, waitFor, within } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import { idOf, renderApp } from '../test/renderApp'

it('home shows the 3 latest projects as cards with a wiring sketch, newest first', async () => {
  const app = await renderApp('/')
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Merhaba')
  expect(screen.getByText('3 proje')).toBeInTheDocument()
  const recent = screen.getByRole('region', { name: 'Son projeler' })
  const cards = within(recent).getAllByRole('link')
  expect(cards.map((c) => c.getAttribute('href'))).toEqual([
    `/p/${idOf(app, '13 Aralık 2026 · XX grubu konseri')}`,
    `/p/${idOf(app, 'Cumartesi provası')}`,
    `/p/${idOf(app, 'Festival B sahnesi')}`,
  ])
  expect(cards[0]).toHaveTextContent('Rio3224-D3 ×2')
  expect(within(cards[0]).getByRole('img', { name: /Kaynak/ })).toBeInTheDocument()
  // kendi çalışmalarım burada değil
  expect(recent).not.toHaveTextContent('Matrix denemesi')
})

it('clicking a device opens a blank page with that device and no cables', async () => {
  const app = await renderApp('/')
  const devices = screen.getByRole('region', { name: 'Cihazlar' })
  expect(within(devices).getAllByRole('button').length).toBeGreaterThanOrEqual(10)
  await app.user.click(within(devices).getByRole('button', { name: 'Behringer X32' }))
  await waitFor(() => expect(app.router.state.location.pathname).toBe('/blank'))
  const draft = app.store.getState().draft!
  expect(draft.devices.map((d) => d.type)).toEqual(['x32'])
  expect(draft.cables).toEqual([])
})

it('no projects yet: the start buttons stay, no recent cards', async () => {
  await renderApp('/', memoryStorage(), { fixtures: false })
  expect(screen.queryByRole('region', { name: 'Son projeler' })).toBeNull()
  const main = screen.getByRole('main')
  expect(within(main).getByRole('link', { name: '+ Yeni proje' })).toBeInTheDocument()
  expect(within(main).getByRole('link', { name: 'Boş sayfa aç' })).toBeInTheDocument()
  expect(within(main).getByRole('region', { name: 'Cihazlar' })).toBeInTheDocument()
})

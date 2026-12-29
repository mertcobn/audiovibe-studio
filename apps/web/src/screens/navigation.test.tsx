import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import { renderApp } from '../test/renderApp'

it('sidebar: newest change first; a search box once there are more than 10, without grey sample text', async () => {
  const app = await renderApp('/panel', memoryStorage(), { fixtures: false })
  for (const name of ['Bir', 'İki', 'Üç']) await app.store.getState().createProject(name)
  const nav = screen.getByRole('navigation', { name: 'Projeler' })
  await waitFor(() => expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Üç', 'İki', 'Bir']))
  expect(screen.queryByRole('searchbox', { name: 'Ara' })).toBeNull()
  for (let i = 4; i <= 11; i++) await app.store.getState().createProject(`Konser ${i}`)
  const search = await screen.findByRole('searchbox', { name: 'Ara' })
  expect(search).not.toHaveAttribute('placeholder')
  await app.user.type(search, 'iki')
  expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['İki'])
  await app.user.clear(search)
  await app.user.type(search, 'yok')
  expect(within(nav).getByText('Eşleşen yok')).toBeInTheDocument()
})

it('an address that does not exist: a page that says so, with a way back (signed in or not)', async () => {
  const out = await renderApp('/olmayan-sayfa', memoryStorage(), { signedIn: false })
  expect(await screen.findByRole('heading', { name: 'Sayfa yok' })).toBeInTheDocument()
  expect(out.router.state.location.pathname).toBe('/olmayan-sayfa')
  cleanup()
  await renderApp('/p/olmayan')
  expect(await screen.findByText('Proje bulunamadı.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Panele dön' })).toHaveAttribute('href', '/panel')
})

it('import errors show at the top of the page, not under the sidebar button', async () => {
  const app = await renderApp('/panel')
  await app.user.upload(screen.getByLabelText('Projeyi içe aktar'), new File(['null'], 'x.json', { type: 'application/json' }))
  const alert = await screen.findByRole('alert')
  expect(within(screen.getByRole('main')).getByRole('alert')).toBe(alert)
  expect(alert).toHaveTextContent('Bu bir audiovibe dosyası değil.')
  await app.user.click(within(alert).getByRole('button', { name: 'Kapat' }))
  expect(screen.queryByRole('alert')).toBeNull()
})

import { screen, waitFor } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import { renderApp } from '../test/renderApp'

// Kullanıcı testi (13 Aralık 2026): "Oluştur"a çift tıklayınca iki "Adsız proje" açılıyordu.
it('double click on Oluştur makes one project', async () => {
  const app = await renderApp('/new', memoryStorage(), { fixtures: false })
  await app.user.dblClick(await screen.findByRole('button', { name: 'Oluştur' }))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/\/equipment$/))
  expect(app.store.getState().workspaces).toHaveLength(1)
  expect(await app.repo.list()).toHaveLength(1)
})

it('notes are capped at the account limit (20 000 characters)', async () => {
  await renderApp('/new', memoryStorage(), { fixtures: false })
  expect(await screen.findByLabelText('Notlar')).toHaveAttribute('maxLength', '20000')
})

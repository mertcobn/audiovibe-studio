import { screen, waitFor, within } from '@testing-library/react'
import { vi } from 'vitest'
import { emptyWorkspace } from '../domain/workspace'
import { fakeAuth, MERT } from '../test/fakeAuth'
import { renderApp } from '../test/renderApp'

afterEach(() => localStorage.clear())

async function openDelete(app: Awaited<ReturnType<typeof renderApp>>) {
  await app.user.click(await screen.findByRole('button', { name: 'Hesabı sil' }))
  return screen.getByRole('dialog', { name: 'Hesap silinsin mi?' })
}

it('signed in: deleting the account asks first, then deletes it and shows the landing page', async () => {
  const { adapter } = fakeAuth(MERT)
  const app = await renderApp('/account', undefined, { auth: adapter, fixtures: false })
  let dialog = await openDelete(app)
  await app.user.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
  expect(adapter.deleteAccount).not.toHaveBeenCalled()
  dialog = await openDelete(app)
  await app.user.click(within(dialog).getByRole('button', { name: 'Hesabı sil' }))
  await waitFor(() => expect(adapter.deleteAccount).toHaveBeenCalled())
  await waitFor(() => expect(adapter.signOut).toHaveBeenCalled())
  expect(await screen.findByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe('/')
})

it('signed in: when deleting fails, the user stays and sees why', async () => {
  const { adapter } = fakeAuth(MERT)
  vi.mocked(adapter.deleteAccount).mockRejectedValueOnce(new Error('x'))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  const app = await renderApp('/account', undefined, { auth: adapter, fixtures: false })
  const dialog = await openDelete(app)
  await app.user.click(within(dialog).getByRole('button', { name: 'Hesabı sil' }))
  expect(await screen.findByText('Hesap silinemedi.')).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe('/account')
  warn.mockRestore()
})

it('preview: deleting removes the work kept in this browser and ends the preview', async () => {
  const app = await renderApp('/account', undefined, { fixtures: false })
  await app.store.getState().createProject('Yerel')
  localStorage.setItem('av.workspaces.v1', JSON.stringify([emptyWorkspace({ id: 'l1', kind: 'project', name: 'Yerel', now: '2026-12-01T00:00:00.000Z' })]))
  const dialog = await openDelete(app)
  expect(dialog).toHaveTextContent('Bu tarayıcıdaki projeler ve sesler silinecek.')
  await app.user.click(within(dialog).getByRole('button', { name: 'Hesabı sil' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeInTheDocument()
  expect(localStorage.getItem('av.workspaces.v1')).toBeNull()
  expect(app.store.getState().workspaces).toEqual([])
  expect(await app.repo.list()).toEqual([])
})

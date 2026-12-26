import { vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import { emptyWorkspace } from '../domain/workspace'
import { fakeAuth, MERT } from '../test/fakeAuth'
import { renderApp } from '../test/renderApp'

afterEach(() => localStorage.clear())

it('signed out: a deep link goes to login and remembers where to return', async () => {
  const { adapter } = fakeAuth(null)
  const app = await renderApp('/p/abc', undefined, { auth: adapter, fixtures: false })
  await app.user.click(await screen.findByRole('button', { name: /Google ile devam et/ }))
  expect(app.router.state.location.pathname).toBe('/login')
  expect(adapter.signInWithGoogle).toHaveBeenCalledWith('/p/abc')
})

it('with Google sign-in there is no preview button', async () => {
  const { adapter } = fakeAuth(null)
  await renderApp('/login', undefined, { auth: adapter, fixtures: false })
  expect(await screen.findByRole('button', { name: /Google ile devam et/ })).toBeEnabled()
  expect(screen.queryByRole('button', { name: 'Önizlemeyi aç' })).toBeNull()
  expect(screen.queryByText('Yakında')).toBeNull()
})

it('while the session is being read, the login page does not flash', async () => {
  const { adapter, release } = fakeAuth(MERT, { pending: true })
  await renderApp('/panel', undefined, { auth: adapter, fixtures: false })
  expect(screen.queryByRole('button', { name: /Google ile devam et/ })).toBeNull()
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
  await act(async () => release())
  expect(await screen.findByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
})

it('signed in: account menu shows the Google name, e-mail and photo', async () => {
  const { adapter } = fakeAuth(MERT)
  const app = await renderApp('/panel', undefined, { auth: adapter, fixtures: false })
  await app.user.click(await screen.findByRole('button', { name: 'Hesap menüsü' }))
  const menu = screen.getByRole('menu')
  expect(within(menu).getByText('Deneme Kullanıcı')).toBeInTheDocument()
  expect(within(menu).getByText('deneme@example.com')).toBeInTheDocument()
  expect(document.querySelector('img[src="https://example.com/a.png"]')).not.toBeNull()
})

it('signed in: a new project is saved to the account', async () => {
  const { adapter, db } = fakeAuth(MERT)
  const app = await renderApp('/new', undefined, { auth: adapter, fixtures: false })
  await app.user.type(await screen.findByLabelText('Proje adı'), 'Hesap projesi')
  await app.user.click(screen.getByRole('button', { name: 'Oluştur' }))
  await waitFor(() => expect([...db.rows.values()].map((r) => r.name)).toEqual(['Hesap projesi']))
})

it('preview work in this browser moves to the account on sign-in', async () => {
  const old = emptyWorkspace({ id: 'local-1', kind: 'project', name: 'Önizleme projesi', now: '2026-12-01T00:00:00.000Z' })
  localStorage.setItem('av.workspaces.v1', JSON.stringify([old]))
  const { adapter, db } = fakeAuth(MERT)
  await renderApp('/panel', undefined, { auth: adapter, fixtures: false })
  const projects = await screen.findByRole('navigation', { name: 'Projeler' })
  expect(await within(projects).findByRole('link', { name: /Önizleme projesi/ })).toBeInTheDocument()
  expect(db.rows.has('local-1')).toBe(true)
  expect(JSON.parse(localStorage.getItem('av.workspaces.v1') ?? '[]')).toEqual([])
})

it('sign out with an unsaved blank page asks first', async () => {
  const { adapter } = fakeAuth(MERT)
  const app = await renderApp('/blank', undefined, { auth: adapter, fixtures: false })
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Hesap menüsü' }))
  await app.user.click(screen.getByRole('menuitem', { name: 'Çıkış yap' }))
  const dialog = screen.getByRole('dialog', { name: 'Değişiklikler kaydedilsin mi?' })
  await app.user.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
  expect(adapter.signOut).not.toHaveBeenCalled()
  await app.user.click(screen.getByRole('button', { name: 'Hesap menüsü' }))
  await app.user.click(screen.getByRole('menuitem', { name: 'Çıkış yap' }))
  await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kaydetmeden çık' }))
  expect(adapter.signOut).toHaveBeenCalled()
  expect(await screen.findByRole('button', { name: /Google ile devam et/ })).toBeInTheDocument()
})

it('sign out with an unsaved blank page: Kaydet ve çık saves it, then signs out', async () => {
  const { adapter, db } = fakeAuth(MERT)
  const app = await renderApp('/blank', undefined, { auth: adapter, fixtures: false })
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Hesap menüsü' }))
  await app.user.click(screen.getByRole('menuitem', { name: 'Çıkış yap' }))
  const dialog = screen.getByRole('dialog')
  await app.user.type(within(dialog).getByLabelText('Çalışma adı'), 'Gain çalışması')
  await app.user.click(within(dialog).getByRole('button', { name: 'Kaydet ve çık' }))
  await waitFor(() => expect(adapter.signOut).toHaveBeenCalled())
  expect(JSON.stringify([...db.rows.values()])).toContain('Gain çalışması')
  expect(db.rows.size).toBe(1)
})

it('preview (no sign-in provider): after Önizlemeyi aç the asked page opens', async () => {
  const app = await renderApp('/account', undefined, { signedIn: false })
  await app.user.click(await screen.findByRole('button', { name: 'Önizlemeyi aç' }))
  expect(app.router.state.location.pathname).toBe('/account')
})

it('account write failure shows an account warning, not a browser-storage one', async () => {
  const { adapter, db } = fakeAuth(MERT)
  db.state.fail = true
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  await renderApp('/panel', undefined, { auth: adapter, fixtures: false })
  expect(await screen.findByText('Kayıt yapılamıyor: hesaba bağlanılamadı.')).toBeInTheDocument()
  expect(screen.queryByText(/tarayıcı depolaması/)).toBeNull()
  expect(warn).toHaveBeenCalled()
  warn.mockRestore()
})

it('login: if this browser cannot save data, the page says the sign-in will not be kept', async () => {
  const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
  try {
    const { adapter } = fakeAuth(null)
    await renderApp('/login', undefined, { auth: adapter, fixtures: false, signedIn: false })
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu tarayıcı site verisini saklamıyor; giriş yenileyince kapanır.')
  } finally {
    spy.mockRestore()
  }
})

it('login: no storage warning when the browser saves data', async () => {
  const { adapter } = fakeAuth(null)
  await renderApp('/login', undefined, { auth: adapter, fixtures: false })
  await screen.findByRole('button', { name: /Google ile devam et/ })
  expect(screen.queryByRole('alert')).toBeNull()
})

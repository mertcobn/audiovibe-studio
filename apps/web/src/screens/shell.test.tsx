import { screen, waitFor, within } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import type { createPanelStore } from '../state/store'
import { renderApp } from '../test/renderApp'

const projectId = (store: ReturnType<typeof createPanelStore>, name: string) =>
  store.getState().workspaces.find((w) => w.name === name)!.id

it('signed out: panel redirects to the login page, Google button waits for Plan 2', async () => {
  const { router } = await renderApp('/account', memoryStorage(), { signedIn: false })
  await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  expect(await screen.findByRole('button', { name: /Google ile devam et/ })).toBeDisabled()
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
})

it('preview opens the panel from the login page', async () => {
  const { router, user } = await renderApp('/login', memoryStorage(), { signedIn: false })
  await user.click(screen.getByRole('button', { name: /Önizlemeyi aç/ }))
  expect(router.state.location.pathname).toBe('/panel')
  expect(screen.getByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
})

it('no guest user: avatar is a placeholder and sign-out ends the preview', async () => {
  const { user, router } = await renderApp('/panel')
  const avatar = screen.getByRole('button', { name: 'Hesap menüsü' })
  expect(screen.queryByText('Misafir')).toBeNull()
  await user.click(avatar)
  const menu = screen.getByRole('menu')
  expect(menu).toHaveTextContent('Önizleme')
  expect(menu).not.toHaveTextContent('Misafir')
  expect(within(menu).getByRole('menuitem', { name: 'Profil' })).toBeInTheDocument()
  expect(within(menu).getByRole('menuitemradio', { name: 'Koyu' })).toBeInTheDocument()
  await user.click(within(menu).getByRole('menuitem', { name: 'Çıkış yap' }))
  expect(router.state.location.pathname).toBe('/login')
})

it('empty panel shows no projects until the user creates one', async () => {
  await renderApp('/panel', memoryStorage(), { fixtures: false })
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).queryAllByRole('link')).toHaveLength(0)
  expect(screen.getByText('Henüz proje yok')).toBeInTheDocument()
})

it('account page counts projects and works', async () => {
  await renderApp('/account')
  expect(await screen.findByText('Google girişi bağlı değil')).toBeInTheDocument()
  expect(screen.queryByText('Misafir')).toBeNull()
  expect(screen.getByTestId('count-projects')).toHaveTextContent('3')
  expect(screen.getByTestId('count-works')).toHaveTextContent('1')
  expect(screen.getByRole('button', { name: 'Hesabı sil' })).toBeEnabled()
})

it('sidebar lists projects and works separately', async () => {
  await renderApp('/panel')
  const projects = screen.getByRole('navigation', { name: 'Projeler' })
  const works = screen.getByRole('navigation', { name: 'Taslaklar' })
  expect(within(projects).getAllByRole('link')).toHaveLength(3)
  expect(within(projects).getByRole('link', { name: /XX grubu konseri/ })).toBeInTheDocument()
  expect(within(works).getAllByRole('link')).toHaveLength(1)
  expect(within(works).getByRole('link', { name: /Matrix denemesi/ })).toBeInTheDocument()
})

it('new project: set up top to bottom; it opens only with a mixer and a source (or Sessiz)', async () => {
  const { user, router } = await renderApp('/new')
  await user.type(await screen.findByLabelText('Proje adı'), 'Pazar konseri')
  await user.click(screen.getByRole('button', { name: 'Oluştur' }))
  expect(await screen.findByRole('heading', { name: 'Cihazlar' })).toBeInTheDocument()
  expect(router.state.location.pathname).toMatch(/^\/p\/.+\/equipment$/)
  const steps = screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))
  // speakers and in-ears are added on the Sahne tab of the workspace
  expect(steps).toEqual(['Mikser', 'Ses kaynağı', 'Stage box ve splitter'])
  expect(screen.queryByRole('button', { name: 'IEM ekle' })).toBeNull()
  const open = () => screen.getByRole('button', { name: 'Cihazları aç →' })
  // stage equipment can be added before the mixer; opening says what is missing
  await user.click(screen.getByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  await user.click(open())
  expect(screen.getByRole('alert')).toHaveTextContent('Mikser seçilmedi · Ses kaynağı seçilmedi')
  expect(router.state.location.pathname).toMatch(/\/equipment$/)
  await user.click(screen.getByRole('button', { name: 'Yamaha CL5 ekle' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Ses kaynağı seçilmedi')
  await user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  expect(screen.queryByRole('alert')).toBeNull()
  await user.click(open())
  expect(await screen.findByRole('tab', { name: 'CL5 1' })).toBeInTheDocument()
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).getByRole('link', { name: /Pazar konseri/ })).toBeInTheDocument()
})

it('rename project updates sidebar', async () => {
  const storage = memoryStorage()
  const first = await renderApp('/panel', storage)
  const id = projectId(first.store, 'Cumartesi provası')
  first.router.navigate(`/p/${id}`)
  const title = await screen.findByLabelText('Proje adı')
  await first.user.clear(title)
  await first.user.type(title, 'Pazar provası{Enter}')
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).getByRole('link', { name: /Pazar provası/ })).toBeInTheDocument()
})

it('a project name is kept while typing, without leaving the field; Esc brings the old one back', async () => {
  const { store, router, user } = await renderApp('/panel')
  const id = projectId(store, 'Cumartesi provası')
  router.navigate(`/p/${id}`)
  const title = await screen.findByLabelText('Proje adı')
  await user.click(title)
  await user.type(title, ' 2')
  expect(store.getState().workspaces.find((w) => w.id === id)?.name).toBe('Cumartesi provası 2')
  await user.keyboard('{Escape}')
  expect(store.getState().workspaces.find((w) => w.id === id)?.name).toBe('Cumartesi provası')
})

it('project page shows equipment summary and status', async () => {
  const { store, router } = await renderApp('/panel')
  router.navigate(`/p/${projectId(store, '13 Aralık 2026 · XX grubu konseri')}`)
  expect(await screen.findByText('Vokal IEM bağlı')).toBeInTheDocument()
  expect(screen.getByText('Rio3224-D3 ×2')).toBeInTheDocument()
  expect(screen.getByText('Wedge 2: kablo yok')).toBeInTheDocument()
})

it('delete asks for confirmation', async () => {
  const { store, router, user } = await renderApp('/panel')
  const id = projectId(store, 'Festival B sahnesi')
  router.navigate(`/p/${id}`)
  await user.click(await screen.findByRole('button', { name: 'Sil' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Festival B sahnesi')
  await user.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
  expect(store.getState().workspaces.some((w) => w.id === id)).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Sil' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sil' }))
  expect(store.getState().workspaces.some((w) => w.id === id)).toBe(false)
  expect(router.state.location.pathname).toBe('/panel')
})

it('a third mixer can be added (REC), the fourth is disabled with the reason', async () => {
  const { store, router, user } = await renderApp('/panel')
  router.navigate(`/p/${projectId(store, 'Festival B sahnesi')}/equipment`)
  await user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  expect(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Behringer X32 ekle' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Yamaha DM7 ekle' })).toBeDisabled()
  expect(screen.getAllByText('En fazla 3 mikser')).toHaveLength(4)
  expect(screen.getByRole('button', { name: 'Yamaha Rio3224-D ekle' })).toBeEnabled()
})

it('equipment: + next to the name, ×N for how many, each added device has its own remove (with its cables, after asking)', async () => {
  const { store, router, user } = await renderApp('/panel')
  const id = projectId(store, '13 Aralık 2026 · XX grubu konseri')
  router.navigate(`/p/${id}/equipment`)
  const row = (await screen.findByRole('button', { name: 'Yamaha Rio3224-D3 ekle' })).closest('li')!
  expect(row).toHaveTextContent('×2')
  await user.click(within(row).getByRole('button', { name: 'Yamaha Rio3224-D3 ekle' }))
  expect(row).toHaveTextContent('×3')
  // the added ones are listed by their own names, each with its own remove
  expect(within(row).getAllByRole('button', { name: /^Rio3224-D3 \d çıkar$/ }).map((b) => b.getAttribute('aria-label'))).toEqual(['Rio3224-D3 1 çıkar', 'Rio3224-D3 2 çıkar', 'Rio3224-D3 3 çıkar'])
  await user.click(within(row).getByRole('button', { name: 'Rio3224-D3 3 çıkar' }))
  expect(row).toHaveTextContent('×2')
  await user.click(screen.getByRole('button', { name: 'Rio3224-D3 2 çıkar' }))
  const dialog = screen.getByRole('dialog', { name: 'Rio3224-D3 2 çıkarılsın mı?' })
  expect(dialog).toHaveTextContent('Bu cihaza bağlı 2 kablo da çıkarılacak.')
  await user.click(within(dialog).getByRole('button', { name: 'Çıkar' }))
  const ws = store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.devices.some((d) => d.id === 'rio3224d3-2')).toBe(false)
  expect(ws.cables.some((c) => c.from.startsWith('rio3224d3-2:') || c.to.startsWith('rio3224d3-2:'))).toBe(false)
  expect(screen.queryByRole('textbox')).toBeNull()
})

it('sidebar warns when browser storage is blocked', async () => {
  const broken = { getItem: () => { throw new Error() }, setItem: () => { throw new Error() }, removeItem: () => {} } as unknown as Storage
  await renderApp('/panel', broken)
  expect(screen.getByText(/Kayıt yapılamıyor/)).toBeInTheDocument()
})

// Kullanıcı testi (13 Aralık 2026): hızlı çıkınca son değişiklik kayboluyor, depo dolu uyarısı görünmüyordu.
const leave = () => {
  const e = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(e)
  return e.defaultPrevented
}

it('closing the page while a change is still being saved asks first', async () => {
  const { store } = await renderApp('/panel')
  const id = projectId(store, 'Cumartesi provası')
  expect(leave()).toBe(false)
  store.getState().update(id, (w) => ({ ...w, notes: 'son' }))
  expect(leave()).toBe(true)
  await waitFor(() => expect(store.getState().pending).toBe(false))
  expect(leave()).toBe(false)
})

it('leaving the tab writes pending changes at once', async () => {
  const { store, repo } = await renderApp('/panel')
  const id = projectId(store, 'Cumartesi provası')
  store.getState().update(id, (w) => ({ ...w, notes: 'hemen' }))
  Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  await waitFor(async () => expect((await repo.get(id))?.notes).toBe('hemen'), { timeout: 300 })
})

it('a full storage shows a warning at the top and closing the page asks', async () => {
  const storage = memoryStorage()
  const { store } = await renderApp('/panel', storage)
  storage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  const id = projectId(store, 'Cumartesi provası')
  store.getState().update(id, (w) => ({ ...w, notes: 'x' }))
  await store.getState().flush()
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('Kayıt yapılamıyor: tarayıcı depolaması dolu.')
  expect(alert.closest('main')).not.toBeNull()
  expect(leave()).toBe(true)
})

it('phone: the side menu opens from the header and closes after picking a project', async () => {
  const { user, router } = await renderApp('/panel')
  const open = screen.getByRole('button', { name: 'Menü' })
  const aside = screen.getByRole('complementary')
  expect(open).toHaveAttribute('aria-expanded', 'false')
  expect(aside).toHaveAttribute('data-open', 'false')
  await user.click(open)
  expect(open).toHaveAttribute('aria-expanded', 'true')
  expect(aside).toHaveAttribute('data-open', 'true')
  await user.click(within(screen.getByRole('navigation', { name: 'Projeler' })).getByRole('link', { name: /XX grubu konseri/ }))
  expect(router.state.location.pathname).toMatch(/^\/p\//)
  expect(aside).toHaveAttribute('data-open', 'false')
  await user.click(open)
  await user.click(screen.getByRole('button', { name: 'Menüyü kapat' }))
  expect(aside).toHaveAttribute('data-open', 'false')
  await user.click(open)
  await user.keyboard('{Escape}')
  expect(aside).toHaveAttribute('data-open', 'false')
})

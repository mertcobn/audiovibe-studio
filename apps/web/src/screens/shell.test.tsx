import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { localRepo, memoryStorage } from '../data/repo'
import { routes } from '../routes'
import { PanelProvider } from '../state/PanelProvider'
import { createPanelStore } from '../state/store'
import { fixtureWorkspaces } from '../test/fixtures'

let n = 0
beforeEach(() => sessionStorage.clear())

/** Önizleme oturumu açık, depoda test projeleri var. */
async function renderApp(path: string, storage: Storage = memoryStorage(), opts: { signedIn?: boolean; fixtures?: boolean } = {}) {
  const { signedIn = true, fixtures = true } = opts
  if (signedIn) sessionStorage.setItem('av.preview', '1')
  const repo = localRepo(storage)
  if (fixtures) for (const ws of fixtureWorkspaces(new Date(), () => `f${++n}`)) await repo.save(ws)
  const store = createPanelStore({ repo, newId: () => `t${++n}` })
  await store.getState().load()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <PanelProvider store={store}>
      <RouterProvider router={router} />
    </PanelProvider>,
  )
  return { store, router, user: userEvent.setup() }
}

const projectId = (store: ReturnType<typeof createPanelStore>, name: string) =>
  store.getState().workspaces.find((w) => w.name === name)!.id

it('signed out: panel redirects to the login page, Google button waits for Plan 2', async () => {
  const { router } = await renderApp('/', memoryStorage(), { signedIn: false })
  expect(router.state.location.pathname).toBe('/login')
  expect(screen.getByRole('button', { name: /Google ile giriş yap/ })).toBeDisabled()
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
})

it('preview opens the panel from the login page', async () => {
  const { router, user } = await renderApp('/login', memoryStorage(), { signedIn: false })
  await user.click(screen.getByRole('button', { name: /Önizlemeyi aç/ }))
  expect(router.state.location.pathname).toBe('/')
  expect(screen.getByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
})

it('no guest user: avatar is a placeholder and sign-out ends the preview', async () => {
  const { user, router } = await renderApp('/')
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
  await renderApp('/', memoryStorage(), { fixtures: false })
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).queryAllByRole('link')).toHaveLength(0)
  expect(screen.getByText('Henüz proje yok')).toBeInTheDocument()
})

it('account page counts projects and works', async () => {
  await renderApp('/account')
  expect(await screen.findByText(/Önizleme: Google ile giriş bağlanınca/)).toBeInTheDocument()
  expect(screen.queryByText('Misafir')).toBeNull()
  expect(screen.getByTestId('count-projects')).toHaveTextContent('3')
  expect(screen.getByTestId('count-works')).toHaveTextContent('1')
  expect(screen.getByRole('button', { name: 'Hesabı sil' })).toBeDisabled()
})

it('sidebar lists projects and works separately', async () => {
  await renderApp('/')
  const projects = screen.getByRole('navigation', { name: 'Projeler' })
  const works = screen.getByRole('navigation', { name: 'Kendi çalışmalarım' })
  expect(within(projects).getAllByRole('link')).toHaveLength(3)
  expect(within(projects).getByRole('link', { name: /XX grubu konseri/ })).toBeInTheDocument()
  expect(within(works).getAllByRole('link')).toHaveLength(1)
  expect(within(works).getByRole('link', { name: /Matrix denemesi/ })).toBeInTheDocument()
})

it('new project starts with empty equipment and opens its equipment page', async () => {
  const { user, router } = await renderApp('/new')
  await user.type(screen.getByLabelText('Proje adı'), 'Pazar konseri')
  await user.click(screen.getByRole('button', { name: 'Oluştur' }))
  expect(await screen.findByRole('heading', { name: 'Ekipman' })).toBeInTheDocument()
  expect(screen.getByText('Henüz cihaz yok')).toBeInTheDocument()
  expect(router.state.location.pathname).toMatch(/^\/p\/.+\/equipment$/)
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).getByRole('link', { name: /Pazar konseri/ })).toBeInTheDocument()
})

it('rename project updates sidebar', async () => {
  const storage = memoryStorage()
  const first = await renderApp('/', storage)
  const id = projectId(first.store, 'Cumartesi provası')
  first.router.navigate(`/p/${id}`)
  const title = await screen.findByLabelText('Proje adı')
  await first.user.clear(title)
  await first.user.type(title, 'Pazar provası{Enter}')
  expect(within(screen.getByRole('navigation', { name: 'Projeler' })).getByRole('link', { name: /Pazar provası/ })).toBeInTheDocument()
})

it('project page shows equipment summary and status', async () => {
  const { store, router } = await renderApp('/')
  router.navigate(`/p/${projectId(store, '13 Aralık 2026 · XX grubu konseri')}`)
  expect(await screen.findByText('Rio3224-D3 ×2')).toBeInTheDocument()
  expect(screen.getByText('Vokal IEM bağlı')).toBeInTheDocument()
  expect(screen.getByText('Wedge 2: kablo yok')).toBeInTheDocument()
})

it('delete asks for confirmation', async () => {
  const { store, router, user } = await renderApp('/')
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
  expect(router.state.location.pathname).toBe('/')
})

it('third mixer add button disabled with reason', async () => {
  const { store, router } = await renderApp('/')
  router.navigate(`/p/${projectId(store, 'Festival B sahnesi')}/equipment`)
  expect(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' })).toBeDisabled()
  expect(screen.getByText('En fazla 2 mikser')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'IEM ekle' })).toBeEnabled()
})

it('add and rename device in equipment', async () => {
  const { store, router, user } = await renderApp('/')
  const id = projectId(store, 'Cumartesi provası')
  router.navigate(`/p/${id}/equipment`)
  await user.click(await screen.findByRole('button', { name: 'Wedge ekle' }))
  const input = screen.getByRole('textbox', { name: 'Wedge 1 adı' })
  await user.clear(input)
  await user.type(input, 'Vokal monitörü{Enter}')
  const ws = store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.devices.find((d) => d.type === 'wedge')?.label).toBe('Vokal monitörü')
})

it('removing Rio from equipment warns about cables', async () => {
  const { store, router, user } = await renderApp('/')
  const id = projectId(store, '13 Aralık 2026 · XX grubu konseri')
  router.navigate(`/p/${id}/equipment`)
  await user.click(await screen.findByRole('button', { name: 'Rio3224-D3 1 çıkar' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Bu cihaza bağlı 31 kablo da çıkarılacak.')
  await user.click(within(dialog).getByRole('button', { name: 'Çıkar' }))
  const ws = store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.devices.some((d) => d.id === 'rio3224d3-1')).toBe(false)
  expect(ws.cables.some((c) => c.from.startsWith('rio3224d3-1:') || c.to.startsWith('rio3224d3-1:'))).toBe(false)
})

it('sidebar warns when browser storage is blocked', async () => {
  const broken = { getItem: () => { throw new Error() }, setItem: () => { throw new Error() }, removeItem: () => {} } as unknown as Storage
  await renderApp('/', broken)
  expect(screen.getByText(/Kayıt yapılamıyor/)).toBeInTheDocument()
})

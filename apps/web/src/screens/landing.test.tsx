import { screen, within } from '@testing-library/react'
import i18n from '../i18n'
import { fakeAuth, MERT } from '../test/fakeAuth'
import { renderApp } from '../test/renderApp'

afterEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('tr')
})

it('signed out: the home address shows the landing page, not the panel', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  expect(screen.getByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeInTheDocument()
  expect(screen.queryByText('Tarayıcıda çalışır.')).toBeNull()
  expect(screen.getByText('Masaüstü tarayıcıda çalışır.')).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe('/')
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
})

it('landing without a sign-in provider: Google ile başla opens the login page', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  await app.user.click(screen.getAllByRole('link', { name: 'Google ile başla' })[0])
  expect(app.router.state.location.pathname).toBe('/login')
})

it('landing: Google ile başla goes straight to Google and returns to the panel', async () => {
  const { adapter } = fakeAuth(null)
  const app = await renderApp('/', undefined, { auth: adapter, fixtures: false })
  await app.user.click(await screen.findByRole('button', { name: 'Google ile başla' }))
  expect(adapter.signInWithGoogle).toHaveBeenCalledWith('/panel')
})

it('landing: the devices are tabs, best mixer first; picking one shows its drawing at the same scale', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  const tabs = (name: string) => within(screen.getByRole('group', { name })).getAllByRole('button').map((b) => b.textContent)
  expect(tabs('Mikser')).toEqual(['PM7', 'DM7', 'CL5', 'X32'])
  expect(tabs('Stage box')).toEqual(['Rio3224-D3', 'RPio622', 'Rio3224-D2', 'Rio3224-D'])
  // panelde nasıl kurulduğu (yazısız çizim): kaynak, stage box, mikser
  expect(screen.getByRole('img', { name: 'Kaynak → RPio622 → PM7' })).toBeInTheDocument()
  const first = screen.getByRole('img', { name: 'Yamaha RIVAGE PM7' })
  const scale = first.getAttribute('viewBox')
  await app.user.click(screen.getByRole('button', { name: 'RPio622' }))
  expect(screen.getByRole('button', { name: 'RPio622' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('img', { name: 'Yamaha RPio622' })).toHaveAttribute('viewBox', scale)
  expect(screen.queryByRole('img', { name: 'Yamaha RIVAGE PM7' })).toBeNull()
  await app.user.click(screen.getByRole('button', { name: 'X32' }))
  expect(screen.getByRole('img', { name: 'Kaynak → X32' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D2' }))
  expect(screen.getByRole('img', { name: 'Kaynak → Rio3224-D2 → CL5' })).toBeInTheDocument()
  // yalnız çizim: tıklamak sayfadan çıkarmaz
  expect(app.router.state.location.pathname).toBe('/')
})

it('one name everywhere', async () => {
  await renderApp('/', undefined, { signedIn: false })
  expect(screen.getByRole('contentinfo')).toHaveTextContent(/© \d{4} audiovibe/)
  expect(document.body).not.toHaveTextContent(/Audio Vibe|audiovibe studio/)
})

it.each([2027, 2028])('the copyright line shows the current year (%i)', async (year) => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(year, 5, 1) })
  try {
    await renderApp('/', undefined, { signedIn: false })
    expect(screen.getByRole('contentinfo')).toHaveTextContent(`© ${year} audiovibe`)
  } finally {
    vi.useRealTimers()
  }
})

it('landing: the privacy notice is linked at the bottom', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  await app.user.click(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'KVKK Aydınlatma Metni' }))
  expect(app.router.state.location.pathname).toBe('/privacy')
  expect(await screen.findByRole('heading', { level: 1, name: 'KVKK Aydınlatma Metni' })).toBeInTheDocument()
})

it('landing reads in English', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  await app.user.click(screen.getByRole('button', { name: 'English' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Live sound mixer simulator' })).toBeInTheDocument()
})

it('signed in: the home address still shows the landing page; Panele gir opens the panel', async () => {
  const { adapter } = fakeAuth(MERT)
  const app = await renderApp('/', undefined, { auth: adapter, fixtures: false })
  expect(await screen.findByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Google ile başla' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Giriş yap' })).toBeNull()
  await app.user.click(screen.getAllByRole('link', { name: 'Panele gir' })[0])
  expect(app.router.state.location.pathname).toBe('/panel')
  expect(await screen.findByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
})

it('the privacy page opens without signing in, in both languages, with the contact address', async () => {
  const app = await renderApp('/privacy', undefined, { signedIn: false })
  expect(screen.getByRole('heading', { level: 1, name: 'KVKK Aydınlatma Metni' })).toBeInTheDocument()
  expect(screen.getAllByText(/audio\.vibe@outlook\.com/).length).toBeGreaterThan(0)
  expect(screen.getByText(/Veri sorumlusu: audiovibe/, { selector: 'p' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'English' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'Privacy Notice' })).toBeInTheDocument()
})

it('the login page links the privacy notice', async () => {
  await renderApp('/login', undefined, { signedIn: false })
  expect(screen.getByRole('link', { name: 'KVKK Aydınlatma Metni' })).toHaveAttribute('href', '/privacy')
})

it('landing: only the hero, no feature or step lists', async () => {
  await renderApp('/', undefined, { signedIn: false })
  expect(screen.queryByRole('heading', { name: 'Neler var' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Nasıl' })).toBeNull()
  expect(screen.getAllByRole('link', { name: 'Google ile başla' })).toHaveLength(1)
})

it('signed in: the logo inside the panel opens the panel home, not the landing page', async () => {
  const { adapter } = fakeAuth(MERT)
  const app = await renderApp('/new', undefined, { auth: adapter, fixtures: false })
  await screen.findByRole('navigation', { name: 'Projeler' })
  expect(app.router.state.location.pathname).toBe('/new')
  await app.user.click(screen.getByRole('link', { name: 'audiovibe' }))
  expect(app.router.state.location.pathname).toBe('/panel')
  expect(await screen.findByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeNull()
})

it('signed out: the panel address asks to sign in, then returns to the panel', async () => {
  const app = await renderApp('/panel', undefined, { signedIn: false })
  expect(app.router.state.location.pathname).toBe('/login')
  expect(app.router.state.location.search).toBe('?next=%2Fpanel')
})

it('returning visitor: while the saved sign-in is still being checked, the landing offers Panele gir, not Giriş yap', async () => {
  const { adapter, release } = fakeAuth(MERT, { pending: true, remembered: true })
  await renderApp('/', undefined, { auth: adapter, fixtures: false })
  expect(screen.getByRole('heading', { level: 1, name: 'Canlı ses mikseri simülatörü' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Giriş yap' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Google ile başla' })).toBeNull()
  expect(screen.getAllByRole('link', { name: 'Panele gir' }).length).toBe(2)
  release()
  expect(await screen.findAllByRole('link', { name: 'Panele gir' })).toHaveLength(2)
})

it('new visitor: while the sign-in check runs, the landing offers Giriş yap', async () => {
  const { adapter } = fakeAuth(null, { pending: true })
  await renderApp('/', undefined, { auth: adapter, fixtures: false })
  expect(screen.getByRole('link', { name: 'Giriş yap' })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Panele gir' })).toBeNull()
})

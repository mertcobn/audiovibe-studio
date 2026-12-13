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
  expect(screen.getByRole('heading', { level: 1, name: 'Konserden önce mikseri kur.' })).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe('/')
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
})

it('landing: Başla opens the login page', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  await app.user.click(screen.getAllByRole('link', { name: 'Başla' })[0])
  expect(app.router.state.location.pathname).toBe('/login')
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
  expect(await screen.findByRole('heading', { level: 1, name: 'Set up the mixer before the show.' })).toBeInTheDocument()
})

it('signed in: the home address opens the panel', async () => {
  const { adapter } = fakeAuth(MERT)
  await renderApp('/', undefined, { auth: adapter, fixtures: false })
  expect(await screen.findByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Konserden önce mikseri kur.' })).toBeNull()
})

it('the privacy page opens without signing in, in both languages, with the contact address', async () => {
  const app = await renderApp('/privacy', undefined, { signedIn: false })
  expect(screen.getByRole('heading', { level: 1, name: 'KVKK Aydınlatma Metni' })).toBeInTheDocument()
  expect(screen.getAllByText(/audio\.vibe@outlook\.com/).length).toBeGreaterThan(0)
  expect(screen.getByText(/Audio Vibe/, { selector: 'p' })).toBeInTheDocument()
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
  expect(screen.getAllByRole('link', { name: 'Başla' })).toHaveLength(1)
})

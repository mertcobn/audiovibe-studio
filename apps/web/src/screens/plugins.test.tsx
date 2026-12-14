import { screen, within } from '@testing-library/react'
import i18n from '../i18n'
import { fakeAuth, MERT } from '../test/fakeAuth'
import { renderApp } from '../test/renderApp'

afterEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('tr')
})

const NAMES = ['Gainer', 'Formant', 'Saturate', 'Compress']

it('landing: the Plugins link in the header opens the plugins page', async () => {
  const app = await renderApp('/', undefined, { signedIn: false })
  await app.user.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Plugins' }))
  expect(app.router.state.location.pathname).toBe('/plugins')
  expect(await screen.findByRole('heading', { level: 1, name: 'Plugins' })).toBeInTheDocument()
})

it('plugins page lists the four plugins, each coming soon', async () => {
  await renderApp('/plugins', undefined, { signedIn: false })
  for (const name of NAMES) {
    const card = screen.getByRole('heading', { level: 2, name }).closest('li') as HTMLElement
    expect(within(card).getByText('Yakında')).toBeInTheDocument()
    expect(within(card).getByText('VST3 · AU · macOS · Windows')).toBeInTheDocument()
    expect(within(card).getByRole('img', { name })).toHaveAttribute('src', `/plugins/${name.toLowerCase()}.png`)
  }
})

it('audiovibe Send can be downloaded for macOS and Windows from the GitHub release', async () => {
  await renderApp('/plugins', undefined, { signedIn: false })
  const card = screen.getByRole('heading', { level: 2, name: 'audiovibe Send' }).closest('li') as HTMLElement
  const base = 'https://github.com/mertcobn/audiovibe-studio/releases/latest/download/'
  expect(within(card).getByRole('link', { name: /macOS/ })).toHaveAttribute('href', base + 'audiovibe-Send-mac.pkg')
  expect(within(card).getByRole('link', { name: /Windows/ })).toHaveAttribute('href', base + 'audiovibe-Send-win.exe')
  expect(within(card).getByText('AU · VST3 · macOS')).toBeInTheDocument()
  expect(within(card).getByText('VST3 · Windows')).toBeInTheDocument()
  expect(within(card).queryByText('Yakında')).toBeNull()
})

it('plugins page reads in English', async () => {
  const app = await renderApp('/plugins', undefined, { signedIn: false })
  await app.user.click(screen.getByRole('button', { name: 'English' }))
  expect((await screen.findAllByText('Coming soon')).length).toBe(4)
})

it('signed in: /plugins still shows the plugins page, not the panel', async () => {
  const { adapter } = fakeAuth(MERT)
  await renderApp('/plugins', undefined, { auth: adapter, fixtures: false })
  expect(await screen.findByRole('heading', { level: 1, name: 'Plugins' })).toBeInTheDocument()
  expect(screen.queryByRole('navigation', { name: 'Projeler' })).toBeNull()
})

it('landing: the footer also links the plugins page (phones hide the header link)', async () => {
  await renderApp('/', undefined, { signedIn: false })
  expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Plugins' })).toHaveAttribute('href', '/plugins')
})

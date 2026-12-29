import { screen, within } from '@testing-library/react'
import i18n from '../i18n'
import { renderApp } from '../test/renderApp'

afterEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('tr')
})

it('the login page switches to English and back', async () => {
  const app = await renderApp('/login', undefined, { signedIn: false })
  await app.user.click(screen.getByRole('button', { name: 'English' }))
  expect(await screen.findByRole('heading', { name: 'Sign in or sign up' })).toBeInTheDocument()
  expect(localStorage.getItem('av.lang')).toBe('en')
  await app.user.click(screen.getByRole('button', { name: 'Türkçe' }))
  expect(await screen.findByRole('heading', { name: 'Giriş yap ya da kaydol' })).toBeInTheDocument()
})

it('the profile page picks the language', async () => {
  const app = await renderApp('/account')
  const group = await screen.findByRole('radiogroup', { name: 'Dil' })
  await app.user.click(within(group).getByRole('radio', { name: 'English' }))
  expect(await screen.findByRole('radiogroup', { name: 'Language' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument()
})

it('setup status and import errors follow the language', async () => {
  await i18n.changeLanguage('en')
  const app = await renderApp('/new', undefined, { fixtures: false })
  await app.user.type(await screen.findByLabelText('Project name'), 'X')
  await app.user.click(screen.getByRole('button', { name: 'Create' }))
  const id = app.store.getState().workspaces[0].id
  await app.router.navigate(`/p/${id}`)
  expect(await screen.findByText('No devices yet', { selector: 'bdi' })).toBeInTheDocument()
  const file = new File(['null'], 'x.json', { type: 'application/json' })
  await app.user.upload(screen.getByLabelText('Import project'), file)
  expect(await screen.findByText('This is not an audiovibe file.')).toBeInTheDocument()
})

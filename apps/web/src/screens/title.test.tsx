import { waitFor } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import { renderApp } from '../test/renderApp'

const titled = (want: string) => waitFor(() => expect(document.title).toBe(want))

it('public pages have the audiovibe tab title', async () => {
  await renderApp('/', memoryStorage(), { signedIn: false })
  await titled('audiovibe')
})

it('plugins, privacy and login name the page after audiovibe', async () => {
  await renderApp('/plugins', memoryStorage(), { signedIn: false })
  await titled('audiovibe · Plugins')
})

it('privacy page title', async () => {
  await renderApp('/privacy', memoryStorage(), { signedIn: false })
  await titled('audiovibe · KVKK Aydınlatma Metni')
})

it('login page title', async () => {
  await renderApp('/login', memoryStorage(), { signedIn: false })
  await titled('audiovibe · Giriş yap')
})

it('panel pages say Panel, a project adds its name', async () => {
  const app = await renderApp('/panel')
  await titled('audiovibe · Panel')
  const id = app.store.getState().workspaces.find((w) => w.name === 'Cumartesi provası')!.id
  await app.router.navigate(`/p/${id}`)
  await titled('audiovibe · Panel · Cumartesi provası')
  await app.router.navigate(`/w/${id}`)
  await titled('audiovibe · Panel · Cumartesi provası')
  await app.router.navigate('/account')
  await titled('audiovibe · Panel')
})

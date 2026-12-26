import { screen, waitFor, within } from '@testing-library/react'
import { exportWorkspace } from '../domain/fileFormat'
import { idOf, renderApp } from '../test/renderApp'

const file = (text: string, name = 'x.audiovibe.json') => new File([text], name, { type: 'application/json' })

it('import of a foreign file shows the error and keeps the app usable', async () => {
  const app = await renderApp('/panel')
  await app.user.upload(screen.getByLabelText('Projeyi içe aktar'), file('{"app":"cl5-demo-learning","version":1}'))
  expect(await screen.findByText('Bu bir audiovibe dosyası değil.')).toBeInTheDocument()
  expect(screen.getByRole('navigation', { name: 'Projeler' })).toBeInTheDocument()
})

it('import of a broken file shows the error', async () => {
  const app = await renderApp('/panel')
  await app.user.upload(screen.getByLabelText('Projeyi içe aktar'), file('{'))
  expect(await screen.findByText('Dosya okunamadı.')).toBeInTheDocument()
})

it('import of an exported project adds a copy and opens it', async () => {
  const app = await renderApp('/panel')
  const ws = app.store.getState().workspaces.find((w) => w.id === idOf(app, 'Cumartesi provası'))!
  await app.user.upload(screen.getByLabelText('Projeyi içe aktar'), file(exportWorkspace(ws)))
  const projects = screen.getByRole('navigation', { name: 'Projeler' })
  // findAll… would settle for the original alone: wait for the copy
  await waitFor(() => expect(within(projects).getAllByRole('link', { name: /Cumartesi provası/ })).toHaveLength(2))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/^\/p\//))
  expect(app.router.state.location.pathname).not.toBe(`/p/${ws.id}`)
})

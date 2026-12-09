import { screen } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

it('a cable can be made from the keyboard: Enter on the jack, then Enter on the source', async () => {
  const app = await renderApp('/')
  const id = idOf(app, '13 Aralık 2026 · XX grubu konseri')
  await app.router.navigate(`/w/${id}?tab=wedge-2`)
  const inJack = await screen.findByRole('button', { name: 'IN' })
  inJack.focus()
  await app.user.keyboard('{Enter}')
  const src = screen.getAllByRole('button', { name: /OUT 6$/ }).find((b) => !(b as HTMLButtonElement).disabled)!
  src.focus()
  await app.user.keyboard('{Enter}')
  const ws = app.store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.cables.some((c) => c.to === 'wedge-2:IN')).toBe(true)
})

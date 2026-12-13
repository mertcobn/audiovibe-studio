import { screen } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

it('a cable can be made from the keyboard: Enter on the input, then Enter on the jack', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, '13 Aralık 2026 · XX grubu konseri')
  await app.router.navigate(`/w/${id}?tab=stage`)
  // on the stage: focus the wedge's input, Enter picks its cable up; Enter on a jack plugs it
  const input = await screen.findByRole('button', { name: 'Wedge 2 IN' })
  input.focus()
  await app.user.keyboard('{Enter}')
  const jack = screen.getByRole('button', { name: 'Rio3224-D3 1 OUT 6' })
  jack.focus()
  await app.user.keyboard('{Enter}')
  const ws = app.store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.cables.some((c) => c.to === 'wedge-2:IN')).toBe(true)
})

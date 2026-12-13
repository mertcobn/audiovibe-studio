import { fireEvent, screen, waitFor } from '@testing-library/react'
import { idOf, renderApp } from '../../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
type App = Awaited<ReturnType<typeof renderApp>>
const wsOf = (app: App, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

async function openStage(name: string) {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, name)}?tab=stage`)
  await screen.findByRole('group', { name: 'Sahne' })
  return app
}

it('PA L/R and Sub L/R are there when the stage opens, without cables, and cannot be removed', async () => {
  const app = await openStage(REHEARSAL)
  await screen.findByRole('button', { name: 'PA L dinle' })
  const ws = wsOf(app, REHEARSAL)
  expect(ws.devices.filter((d) => d.type === 'pa' || d.type === 'sub').map((d) => d.label)).toEqual(['PA L', 'PA R', 'Sub L', 'Sub R'])
  expect(ws.cables).toEqual([])
  expect(screen.queryByRole('button', { name: 'PA L çıkar' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'PA ekle' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Sub ekle' })).toBeNull()
  // the Rio's outputs on its plate; AES 17-24 take no cable
  expect(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 16' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Rio3224-D 1 OUT 17' })).toBeNull()
  expect(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 8' })).toBeInTheDocument()
})

it('wedges are added one by one up to 8 and removed with their cable', async () => {
  const app = await openStage(REHEARSAL)
  const add = screen.getByRole('button', { name: 'Wedge ekle' })
  for (let i = 0; i < 8; i++) await app.user.click(add)
  expect(add).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Wedge 8 dinle' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Wedge 3 IN' }))
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 4' }))
  await app.user.click(screen.getByRole('button', { name: 'Wedge 3 çıkar' }))
  expect(wsOf(app, REHEARSAL).devices.some((d) => d.id === 'wedge-3')).toBe(false)
  expect(wsOf(app, REHEARSAL).cables).toEqual([])
  expect(add).toBeEnabled()
})

it('side fill comes as a pair, once', async () => {
  const app = await openStage(REHEARSAL)
  await app.user.click(screen.getByRole('button', { name: 'Side fill ekle' }))
  expect(screen.getByRole('button', { name: 'Side fill L dinle' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Side fill R dinle' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Side fill ekle' })).toBeDisabled()
})

it('press an input, then a jack: the cable is plugged and drawn; pressing the jack again pulls it out', async () => {
  const app = await openStage(REHEARSAL)
  const input = screen.getByRole('button', { name: 'IEM 1 L' })
  await app.user.click(input)
  expect(input).toHaveAttribute('aria-pressed', 'true')
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 7' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([{ from: 'rio3224d-1:OUT7', to: 'iem-1:L' }])
  expect(document.querySelector('[data-cable="iem-1:L"]')).not.toBeNull()
  expect(screen.getByRole('button', { name: 'IEM 1 L' })).toHaveAttribute('aria-pressed', 'false')
  // moving the cable to another jack
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 L' }))
  await app.user.click(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 2' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([{ from: 'cl5-1:OMNIOUT2', to: 'iem-1:L' }])
  await app.user.click(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 2' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([])
})

it('Escape puts the picked cable down; the keyboard works too', async () => {
  const app = await openStage(REHEARSAL)
  const input = screen.getByRole('button', { name: 'IEM 1 R' })
  input.focus()
  await app.user.keyboard('{Enter}')
  expect(input).toHaveAttribute('aria-pressed', 'true')
  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'IEM 1 R' })).toHaveAttribute('aria-pressed', 'false'))
})

it('the listen button of a card puts it on the computer\'s speakers', async () => {
  const app = await openStage(CONCERT)
  const listen = screen.getByRole('button', { name: 'Wedge 1 dinle' })
  await app.user.click(listen)
  expect(screen.getByRole('button', { name: 'Wedge 1 dinle' })).toHaveAttribute('aria-pressed', 'true')
  expect(wsOf(app, CONCERT).listen?.hear).toBe('stage')
})

it('a cable and the SIGNAL lamp light while its Rio output has signal', async () => {
  const { rioOutMeters } = await import('@audiovibe/engine')
  await openStage(CONCERT)
  expect(document.querySelector('[data-cable="wedge-1:IN"]')).not.toHaveAttribute('data-hot')
  rioOutMeters.setState({ jacks: { 'Y1.OUT5': -10 } })
  await waitFor(() => expect(document.querySelector('[data-cable="wedge-1:IN"]')).toHaveAttribute('data-hot'))
  expect(document.querySelector('[data-card="wedge-1"] [data-signal]')).toHaveAttribute('data-signal', 'on')
  expect(document.querySelector('[data-cable="pa-1:IN"]')).not.toHaveAttribute('data-hot')
  rioOutMeters.setState({ jacks: {} })
})

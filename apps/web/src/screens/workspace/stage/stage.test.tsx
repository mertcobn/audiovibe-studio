import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
type App = Awaited<ReturnType<typeof renderApp>>
const wsOf = (app: App, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

async function openStage(name: string) {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, name)}?tab=stage`)
  await screen.findByRole('group', { name: 'Sahne' })
  // the opening set (PA, wedges, IEMs) comes just after the stage itself
  await screen.findByRole('button', { name: 'Wedge 1 dinle' })
  return app
}

it('the stage opens with PA L/R, 2 subs, 3 wedges, 2 IEMs and a Tonmeister, without cables; PA and subs cannot be removed', async () => {
  const app = await openStage(REHEARSAL)
  await screen.findByRole('button', { name: 'PA L dinle' })
  const ws = wsOf(app, REHEARSAL)
  expect(ws.devices.filter((d) => d.type === 'pa' || d.type === 'sub').map((d) => d.label)).toEqual(['PA L', 'PA R', 'Sub L', 'Sub R'])
  for (const name of ['Wedge 3', 'IEM 2', 'Tonmeister IEM 1']) expect(screen.getByRole('button', { name: `${name} dinle` })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Wedge 4 dinle' })).toBeNull()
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
  for (let i = 0; i < 5; i++) await app.user.click(add)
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

it('the cable starts from a jack too: press an output, then an input', async () => {
  const app = await openStage(REHEARSAL)
  const jack = screen.getByRole('button', { name: 'Rio3224-D 1 OUT 7' })
  await app.user.click(jack)
  expect(jack).toHaveAttribute('aria-pressed', 'true')
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 L' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([{ from: 'rio3224d-1:OUT7', to: 'iem-1:L' }])
  expect(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 7' })).toHaveAttribute('aria-pressed', 'false')
  // pressing the picked jack again puts it down; pressing another free jack picks that one instead
  const free = screen.getByRole('button', { name: 'CL5 1 OMNI OUT 3' })
  await app.user.click(free)
  await app.user.click(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 4' }))
  expect(free).toHaveAttribute('aria-pressed', 'false')
  expect(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 4' })).toHaveAttribute('aria-pressed', 'true')
  await app.user.click(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 4' }))
  expect(screen.getByRole('button', { name: 'CL5 1 OMNI OUT 4' })).toHaveAttribute('aria-pressed', 'false')
  expect(wsOf(app, REHEARSAL).cables).toHaveLength(1)
})

it('dragging from a jack onto an input plugs it; dragging a used jack moves its cable', async () => {
  const app = await openStage(REHEARSAL)
  const drag = (from: Element, to: Element) => {
    fireEvent.pointerDown(from, { button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(from, { clientX: 40, clientY: 40 })
    document.elementFromPoint = () => to
    fireEvent.pointerUp(to, { clientX: 40, clientY: 40 })
    fireEvent.click(to)
  }
  drag(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 2' }), screen.getByRole('button', { name: 'Wedge 2 IN' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([{ from: 'rio3224d-1:OUT2', to: 'wedge-2:IN' }])
  drag(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 2' }), screen.getByRole('button', { name: 'Wedge 3 IN' }))
  expect(wsOf(app, REHEARSAL).cables).toEqual([{ from: 'rio3224d-1:OUT2', to: 'wedge-3:IN' }])
  Reflect.deleteProperty(document, 'elementFromPoint')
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

it('the monitor mixer (second tab) is at the side of the stage; moving the tabs moves it', async () => {
  const app = await openStage(REHEARSAL)
  const id = idOf(app, REHEARSAL)
  const { addDevice, moveDevice } = await import('../../../domain/workspace')
  app.store.getState().update(id, (w) => { const r = addDevice(w, 'x32'); return r.ok ? r.ws : w })
  await waitFor(() => expect(document.querySelector('[data-plate="x32-1"]')?.getAttribute('data-at')).toBe('mon'))
  expect(document.querySelector('[data-plate="cl5-1"]')?.getAttribute('data-at')).toBe('foh')
  expect(within(screen.getByRole('group', { name: 'Sahne' })).getByText('MON')).toBeInTheDocument()
  app.store.getState().update(id, (w) => moveDevice(w, 'x32-1', 0))
  await waitFor(() => expect(document.querySelector('[data-plate="cl5-1"]')?.getAttribute('data-at')).toBe('mon'))
  expect(document.querySelector('[data-plate="x32-1"]')?.getAttribute('data-at')).toBe('foh')
})

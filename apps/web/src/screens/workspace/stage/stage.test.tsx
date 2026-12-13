import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
type App = Awaited<ReturnType<typeof renderApp>>
const wsOf = (app: App, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

async function openStage(name: string) {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, name)}?tab=stage`)
  await screen.findByRole('img', { name: 'Sahne görünümü' })
  return app
}

it('PA asks its type and adds PA L and PA R, without cables; a second PA cannot be added', async () => {
  const app = await openStage(REHEARSAL)
  const cables = wsOf(app, REHEARSAL).cables.length
  await app.user.click(screen.getByRole('button', { name: 'PA ekle' }))
  await app.user.click(within(screen.getByRole('dialog', { name: 'PA türü' })).getByRole('button', { name: 'Line array' }))
  expect(screen.getByRole('button', { name: 'PA L' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'PA R' })).toBeInTheDocument()
  const ws = wsOf(app, REHEARSAL)
  expect(ws.stage?.pa).toBe('array')
  expect(ws.cables).toHaveLength(cables)
  expect(screen.getByRole('button', { name: 'PA ekle' })).toBeDisabled()
})

it('Sub asks the arrangement and box count', async () => {
  const app = await openStage(REHEARSAL)
  await app.user.click(screen.getByRole('button', { name: 'Sub ekle' }))
  const pick = within(screen.getByRole('dialog', { name: 'Sub dizilimi' }))
  await app.user.click(pick.getByRole('button', { name: 'Cardioid' }))
  expect(pick.getByText('6')).toBeInTheDocument()
  await app.user.click(pick.getByRole('button', { name: 'Kutu +' }))
  expect(pick.getByRole('button', { name: 'Kutu +' })).toBeDisabled()
  await app.user.click(pick.getByRole('button', { name: 'Ekle' }))
  expect(screen.getByRole('button', { name: 'Sub L' })).toBeInTheDocument()
  expect(wsOf(app, REHEARSAL).stage?.subs).toEqual({ kind: 'cardioid', boxes: 8 })
  // the arrangement can be changed from the sub's menu: end-fire leaves one Sub
  await app.user.click(screen.getByRole('button', { name: 'Sub L' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Sub dizilimi' })).getByRole('button', { name: 'End-fire' }))
  expect(wsOf(app, REHEARSAL).devices.filter((d) => d.type === 'sub').map((d) => d.label)).toEqual(['Sub'])
})

it('wedge buttons stop at 16', async () => {
  const app = await openStage(REHEARSAL)
  const add = screen.getByRole('button', { name: 'Wedge ekle' })
  for (let i = 0; i < 16; i++) await app.user.click(add)
  expect(add).toBeDisabled()
  expect(wsOf(app, REHEARSAL).stage?.order).toHaveLength(17) // the IEM and 16 wedges
}, 20_000)

it('plan button switches the view and is saved', async () => {
  const app = await openStage(REHEARSAL)
  const plan = screen.getByRole('button', { name: 'Plan' })
  await app.user.click(plan)
  expect(plan).toHaveAttribute('aria-pressed', 'true')
  expect(wsOf(app, REHEARSAL).stage?.plan).toBe(true)
})

it('an item menu removes a pair with its cables, after asking', async () => {
  const app = await openStage(CONCERT)
  await app.user.click(screen.getByRole('button', { name: 'PA 1' }))
  await app.user.click(within(screen.getByRole('complementary', { name: 'PA 1' })).getByRole('button', { name: 'Çıkar' }))
  await app.user.click(within(screen.getByRole('dialog', { name: 'PA 1 çıkarılsın mı?' })).getByRole('button', { name: 'Çıkar' }))
  const ws = wsOf(app, CONCERT)
  expect(ws.devices.some((d) => d.type === 'pa')).toBe(false)
  expect(ws.cables.some((c) => c.to.startsWith('pa-'))).toBe(false)
})

it('Alt + arrows move a wedge along the front row', async () => {
  const app = await openStage(CONCERT)
  const before = wsOf(app, CONCERT).stage?.order ?? ['iem-1', 'iem-2', 'wedge-1', 'wedge-2']
  expect(before).toEqual(['iem-1', 'iem-2', 'wedge-1', 'wedge-2'])
  screen.getByRole('button', { name: 'Wedge 1' }).focus()
  await app.user.keyboard('{Alt>}{ArrowRight}{/Alt}')
  expect(wsOf(app, CONCERT).stage?.order).toEqual(['iem-1', 'iem-2', 'wedge-2', 'wedge-1'])
})

it('dragging the wedge\'s jack onto a Rio opens that Rio\'s outputs; picking one plugs it', async () => {
  const app = await openStage(CONCERT)
  const rio = screen.getByRole('button', { name: 'Rio3224-D3 1' })
  const prev = document.elementFromPoint
  document.elementFromPoint = () => rio
  try {
    const jack = screen.getByRole('button', { name: 'Wedge 2 kablosunu çek' })
    fireEvent.pointerDown(jack, { button: 0, pointerId: 1, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(jack, { pointerId: 1, clientX: 200, clientY: 50 })
    fireEvent.pointerUp(jack, { pointerId: 1, clientX: 200, clientY: 50 })
  } finally {
    document.elementFromPoint = prev
  }
  const input = within(await screen.findByRole('region', { name: 'Wedge 2 IN' }))
  // only that Rio's outputs; a used one is shown disabled
  expect(input.queryByRole('button', { name: /Rio3224-D3 2/ })).toBeNull()
  expect(input.getByRole('button', { name: 'Rio3224-D3 1 OUT 1' })).toBeDisabled()
  await app.user.click(input.getByRole('button', { name: 'Rio3224-D3 1 OUT 6' }))
  expect(wsOf(app, CONCERT).cables).toContainEqual({ from: 'rio3224d3-1:OUT6', to: 'wedge-2:IN' })
})

it('IEM cables go to the transmitter in monitor world', async () => {
  await openStage(CONCERT)
  expect(screen.getByRole('button', { name: 'Vokal IEM TX' })).toBeInTheDocument()
  expect(document.querySelector('[data-cable="iem-1:L"]')).not.toBeNull()
})

it('every cable to the stage is one path; clicking a cable selects it and Delete unplugs it', async () => {
  const app = await openStage(CONCERT)
  expect(document.querySelectorAll('[data-cable]')).toHaveLength(7)
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D3 1 OUT 5 → Wedge 1 IN' }))
  expect(screen.getByRole('region', { name: 'Kablo' })).toHaveTextContent('Rio3224-D3 1 OUT 5 → Wedge 1 IN')
  await app.user.keyboard('{Delete}')
  expect(wsOf(app, CONCERT).cables.some((c) => c.to === 'wedge-1:IN')).toBe(false)
  expect(document.querySelectorAll('[data-cable]')).toHaveLength(6)
})

it('standing somewhere sets room hearing; IEM takılı only at an IEM spot', async () => {
  const app = await openStage(CONCERT)
  expect(screen.queryByRole('button', { name: 'IEM takılı' })).toBeNull()
  await app.user.click(screen.getByRole('button', { name: 'Wedge 1 yerinde dur' }))
  expect(wsOf(app, CONCERT).listen?.hear).toBe('room')
  expect(screen.getByLabelText('Neredesin')).toHaveValue('wedge-1')
  expect(screen.queryByRole('button', { name: 'IEM takılı' })).toBeNull()
  await app.user.selectOptions(screen.getByLabelText('Neredesin'), 'iem-2')
  await app.user.click(screen.getByRole('button', { name: 'IEM takılı' }))
  expect(wsOf(app, CONCERT).stage).toMatchObject({ at: 'iem-2', ears: true })
})

it('a cable glows while its Rio output has signal', async () => {
  const { rioOutMeters } = await import('@audiovibe/engine')
  await openStage(CONCERT)
  expect(document.querySelector('[data-cable="wedge-1:IN"]')).not.toHaveAttribute('data-hot')
  rioOutMeters.setState({ jacks: { 'Y1.OUT5': -10 } })
  await waitFor(() => expect(document.querySelector('[data-cable="wedge-1:IN"]')).toHaveAttribute('data-hot'))
  expect(document.querySelector('[data-cable="pa-1:IN"]')).not.toHaveAttribute('data-hot')
  rioOutMeters.setState({ jacks: {} })
})

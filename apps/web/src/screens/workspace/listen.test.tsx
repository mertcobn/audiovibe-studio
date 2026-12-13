import { listening, transport } from '@audiovibe/engine'
import { screen, waitFor, within } from '@testing-library/react'
import { idOf, renderApp } from '../../test/renderApp'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
const wsOf = (app: Awaited<ReturnType<typeof renderApp>>, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!

it('the player bar is there only with the site\'s sounds', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  expect(within(bar).getByRole('button', { name: 'Duraklat' })).toBeInTheDocument()
  expect(within(bar).getByRole('button', { name: 'Kulaklık' })).toHaveAttribute('aria-pressed', 'true')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  expect(screen.queryByRole('region', { name: 'Sitenin sesleri' })).toBeNull()
})

it('Sahne: the stage from where you stand; Yalnız bunu dinle: that wedge alone', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=stage`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  await app.user.click(within(bar).getByRole('button', { name: 'Sahne' }))
  expect(wsOf(app, CONCERT).listen?.hear).toBe('room')
  expect(listening.getState().hear).toBe('stage')
  // at FOH: the PA (on the second Rio, UNIT ID 2) and the cabled wedge, each with its own gains; IEMs are not worn
  const heard = listening.getState().listeners
  expect(heard.map((l) => l.inputs)).toEqual(expect.arrayContaining([['Y2.OUT1'], ['Y2.OUT2'], ['Y1.OUT5']]))
  expect(heard.some((l) => l.place === 'ST')).toBe(false)
  const paL = heard.find((l) => l.inputs[0] === 'Y2.OUT1')!
  expect(paL.gains![0]).toBeGreaterThan(paL.gains![1])
  await app.user.click(await screen.findByRole('button', { name: 'Wedge 1' }))
  const solo = screen.getByRole('button', { name: 'Yalnız bunu dinle' })
  expect(solo).toHaveAttribute('aria-pressed', 'false')
  await app.user.click(solo)
  expect(solo).toHaveAttribute('aria-pressed', 'true')
  expect(listening.getState().listeners).toEqual([{ place: 'C', sub: false, inputs: ['Y1.OUT5'] }])
  expect(within(bar).getByRole('button', { name: 'Sahne' })).toHaveAttribute('aria-pressed', 'true')
})

it('standing at a wedge brings it close: the wedge is louder there than at FOH', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=stage`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  await app.user.click(within(bar).getByRole('button', { name: 'Sahne' }))
  const wedge = () => listening.getState().listeners.find((l) => l.inputs[0] === 'Y1.OUT5')!.gains!
  const atFoh = Math.hypot(...wedge())
  await app.user.selectOptions(screen.getByLabelText('Neredesin'), 'wedge-1')
  expect(wsOf(app, CONCERT).stage?.at).toBe('wedge-1')
  expect(Math.hypot(...wedge())).toBeGreaterThan(atFoh * 4)
  // at an in-ear's place with the IEM in, only the in-ear is heard
  await app.user.click(screen.getByRole('button', { name: 'Vokal IEM yerinde dur' }))
  await app.user.click(screen.getByRole('button', { name: 'IEM takılı' }))
  expect(listening.getState().listeners).toEqual([{ place: 'ST', sub: false, inputs: ['Y1.OUT1', 'Y1.OUT2'], gains: [1, 1] }])
})

it('each project keeps its own place in the song: a new project starts at 0:00', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Sitenin sesleri' })
  transport.setState({ duration: 300, position: 90 })
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  await screen.findByRole('heading', { name: REHEARSAL })
  await waitFor(() => expect(transport.getState().position).toBe(0))
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  await screen.findByRole('region', { name: 'Sitenin sesleri' })
  await waitFor(() => expect(transport.getState().position).toBe(90))
})

it('the position bar works from the keyboard: arrows 10 s, Home and End', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=wedge-1`)
  const bar = await screen.findByRole('region', { name: 'Sitenin sesleri' })
  transport.setState({ status: 'ready', duration: 300, position: 90 })
  const slider = await within(bar).findByRole('slider', { name: /Konum|konum/ })
  await waitFor(() => expect(slider).toHaveAttribute('tabindex', '0'))
  slider.focus()
  await app.user.keyboard('{ArrowRight}')
  expect(transport.getState().position).toBe(100)
  await app.user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(transport.getState().position).toBe(80)
  await app.user.keyboard('{End}')
  expect(transport.getState().position).toBe(300)
  await app.user.keyboard('{Home}')
  expect(transport.getState().position).toBe(0)
})

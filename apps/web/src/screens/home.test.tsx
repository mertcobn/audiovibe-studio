import { screen, waitFor, within } from '@testing-library/react'
import { memoryStorage } from '../data/repo'
import { idOf, renderApp } from '../test/renderApp'

it('home shows the 3 latest projects as cards with a wiring sketch, newest first', async () => {
  const app = await renderApp('/panel')
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Merhaba')
  expect(screen.getByText('3 proje')).toBeInTheDocument()
  const recent = screen.getByRole('region', { name: 'Son projeler' })
  const cards = within(recent).getAllByRole('link')
  expect(cards.map((c) => c.getAttribute('href'))).toEqual([
    `/p/${idOf(app, '13 Aralık 2026 · XX grubu konseri')}`,
    `/p/${idOf(app, 'Cumartesi provası')}`,
    `/p/${idOf(app, 'Festival B sahnesi')}`,
  ])
  expect(cards[0]).toHaveTextContent('Rio3224-D3 ×2')
  expect(within(cards[0]).getByRole('img', { name: /Kaynak/ })).toBeInTheDocument()
  // kendi çalışmalarım burada değil
  expect(recent).not.toHaveTextContent('Matrix denemesi')
})

it('clicking a device opens a new project (saved by itself) with that device and no cables', async () => {
  const app = await renderApp('/panel')
  const devices = screen.getByRole('region', { name: 'Bir cihazla başla' })
  // sahne içi ekipman (PA, sub, wedge, IEM…) burada değil, Sahne sekmesinden eklenir (Mert, 13 Aralık 2026)
  expect(within(devices).getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Behringer X32', 'Yamaha CL5', 'Yamaha DM7', 'Yamaha RIVAGE PM7', 'Yamaha Rio3224-D', 'Yamaha Rio3224-D2', 'Yamaha Rio3224-D3', 'Yamaha RPio622', 'Analog splitter 32',
  ])
  // türüne göre gruplu (Mert, 14 Aralık 2026)
  const group = (name: string) => within(within(devices).getByRole('group', { name })).getAllByRole('button').map((b) => b.textContent)
  expect(within(devices).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Mikser', 'Stage box', 'Splitter'])
  expect(group('Mikser')).toEqual(['Behringer X32', 'Yamaha CL5', 'Yamaha DM7', 'Yamaha RIVAGE PM7'])
  expect(group('Stage box')).toEqual(['Yamaha Rio3224-D', 'Yamaha Rio3224-D2', 'Yamaha Rio3224-D3', 'Yamaha RPio622'])
  expect(group('Splitter')).toEqual(['Analog splitter 32'])
  await app.user.click(within(devices).getByRole('button', { name: 'Behringer X32' }))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/^\/p\/.+\/equipment$/))
  const ws = app.store.getState().workspaces.find((w) => w.name === 'Behringer X32')!
  expect(ws.kind).toBe('project')
  expect(ws.devices.map((d) => d.type)).toEqual(['x32'])
  expect(ws.cables).toEqual([])
  expect(app.store.getState().draft).toBeNull()
})

it('no projects yet: the start buttons stay, no recent cards', async () => {
  await renderApp('/panel', memoryStorage(), { fixtures: false })
  expect(screen.queryByRole('region', { name: 'Son projeler' })).toBeNull()
  const main = screen.getByRole('main')
  expect(within(main).getByRole('link', { name: '+ Yeni proje' })).toBeInTheDocument()
  expect(within(main).getByRole('link', { name: 'Taslak aç' })).toBeInTheDocument()
  expect(within(main).getByRole('region', { name: 'Bir cihazla başla' })).toBeInTheDocument()
})

it('project cards list only mixers, stage boxes and splitters, not the stage gear', async () => {
  const app = await renderApp('/panel')
  const { addStageItem, withBasics } = await import('../domain/stage')
  app.store.getState().update(idOf(app, '13 Aralık 2026 · XX grubu konseri'), (w) => addStageItem(withBasics(w), 'sidefill'))
  const recent = screen.getByRole('region', { name: 'Son projeler' })
  await waitFor(() => expect(within(recent).getAllByRole('link')[0]).toHaveTextContent('Rio3224-D3 ×2'))
  const card = within(recent).getAllByRole('link')[0]
  // ekipman çipleri (kablolama çizimi ayrı: sahneye takılanları da çizer)
  const chips = within(card).getAllByText(/ ×\d+$/).filter((el) => !el.closest('[role="img"]')).map((el) => el.textContent)
  expect(chips).toEqual(['CL5 ×1', 'Rio3224-D3 ×2'])
})

it('with projects too, the page offers a new project and a blank page, each saying how it is saved', async () => {
  await renderApp('/panel')
  const main = screen.getByRole('main')
  expect(within(main).getByRole('link', { name: '+ Yeni proje' })).toHaveAccessibleDescription('Kendiliğinden kaydedilir')
  expect(within(main).getByRole('link', { name: 'Taslak aç' })).toHaveAccessibleDescription('Kaydedince kalır')
})

it('every device has its own drawing', async () => {
  await renderApp('/panel')
  const devices = screen.getByRole('region', { name: 'Bir cihazla başla' })
  const drawings = within(devices).getAllByRole('button').map((b) => b.querySelector('svg')!.innerHTML)
  expect(new Set(drawings).size).toBe(drawings.length)
})

it('more than 3 projects: Tümü opens every project, newest first', async () => {
  const app = await renderApp('/panel')
  await app.store.getState().createProject('Dördüncü')
  const recent = await screen.findByRole('region', { name: 'Son projeler' })
  expect(within(recent).getAllByRole('link')).toHaveLength(3)
  await app.user.click(within(recent).getByRole('button', { name: 'Tümü (4)' }))
  const cards = within(recent).getAllByRole('link')
  expect(cards).toHaveLength(4)
  expect(cards[0]).toHaveTextContent('Dördüncü')
  await app.user.click(within(recent).getByRole('button', { name: 'Daha az' }))
  expect(within(recent).getAllByRole('link')).toHaveLength(3)
})

import { screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { idOf, renderApp } from '../../test/renderApp'
import { fitScale } from '../../ui/FitFrame'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'
const ledOf = (el: HTMLElement) => el.querySelector('[data-led]')?.getAttribute('data-led')

it('fitScale fits the console canvas inside the box', () => {
  expect(fitScale(1273, 1000, 2546, 1300)).toBeCloseTo(0.5)
  expect(fitScale(2546, 650, 2546, 1300)).toBeCloseTo(0.5)
  expect(fitScale(0, 0, 2546, 1300)).toBe(0)
})

it('tabs follow devices and + Cihaz adds a tab', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  const tabs = await screen.findByRole('tablist')
  expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['CL5 1', 'Rio3224-D 1', 'Band (multitrack) 1', 'IEM 1', '+ Cihaz'])
  await app.user.click(within(tabs).getByRole('tab', { name: '+ Cihaz' }))
  await app.user.click(screen.getByRole('button', { name: 'Wedge ekle' }))
  expect(screen.getByRole('tab', { name: 'Wedge 1' })).toHaveAttribute('aria-selected', 'true')
})

it('CL5 tab fits the console and has a fullscreen button', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=cl5-1`)
  expect(await screen.findByText('Yamaha CL5 burada açılacak')).toBeInTheDocument()
  const request = vi.fn().mockResolvedValue(undefined)
  HTMLElement.prototype.requestFullscreen = request
  await app.user.click(screen.getByRole('button', { name: 'Tam ekran' }))
  expect(request).toHaveBeenCalled()
  expect(screen.getByText(/OMNI IN 1–8/)).toBeInTheDocument()
})

it('click Rio OUT 1 then IEM 1 L creates a cable and IEM LED turns green when L and R connected', async () => {
  const app = await renderApp('/')
  const id = idOf(app, REHEARSAL)
  await app.router.navigate(`/w/${id}?tab=rio3224d-1`)
  const iemTab = await screen.findByRole('tab', { name: 'IEM 1' })
  expect(ledOf(iemTab)).toBe('warn')
  await app.user.click(screen.getByRole('button', { name: 'OUT 1' }))
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 L' }))
  await app.user.click(screen.getByRole('button', { name: 'OUT 2' }))
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 R' }))
  expect(app.store.getState().workspaces.find((w) => w.id === id)!.cables).toEqual(
    expect.arrayContaining([{ from: 'rio3224d-1:OUT1', to: 'iem-1:L' }, { from: 'rio3224d-1:OUT2', to: 'iem-1:R' }]),
  )
  expect(ledOf(screen.getByRole('tab', { name: 'IEM 1' }))).toBe('ok')
})

it('used input is shown disabled with reason', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=rio3224d3-1`)
  await app.user.click(await screen.findByRole('button', { name: 'OUT 10' }))
  const target = screen.getByRole('button', { name: 'Vokal IEM L' })
  expect(target).toBeDisabled()
  expect(target).toHaveTextContent('dolu')
  expect(screen.getByRole('button', { name: 'Wedge 2 IN' })).toBeEnabled()
})

it('unplug from listener tab', async () => {
  const app = await renderApp('/')
  const id = idOf(app, CONCERT)
  await app.router.navigate(`/w/${id}?tab=iem-1`)
  await app.user.click(await screen.findByRole('button', { name: 'L' }))
  expect(screen.getByText('Bağlı: Rio3224-D3 1 OUT 1')).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Kabloyu çıkar' }))
  expect(app.store.getState().workspaces.find((w) => w.id === id)!.cables.some((c) => c.to === 'iem-1:L')).toBe(false)
  expect(ledOf(screen.getByRole('tab', { name: 'Vokal IEM' }))).toBe('warn')
})

it('rename device from its tab', async () => {
  const app = await renderApp('/')
  const id = idOf(app, CONCERT)
  await app.router.navigate(`/w/${id}?tab=wedge-1`)
  const name = await screen.findByRole('textbox', { name: 'Cihaz adı' })
  await app.user.clear(name)
  await app.user.type(name, 'Davul monitörü{Enter}')
  expect(screen.getByRole('tab', { name: 'Davul monitörü' })).toBeInTheDocument()
})

it('leave unsaved work asks', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  const dialog = screen.getByRole('dialog', { name: 'Kaydetmeden çıkılsın mı?' })
  await app.user.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
  expect(app.router.state.location.pathname).toBe('/blank')
  expect(screen.getByRole('tab', { name: 'CL5 1' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kaydetmeden çık' }))
  expect(app.router.state.location.pathname).toMatch(/^\/p\//)
  expect(app.store.getState().draft).toBeNull()
})

it('save blank page moves it to Kendi çalışmalarım', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'IEM ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Kaydet' }))
  const dialog = screen.getByRole('dialog')
  await app.user.type(within(dialog).getByLabelText('Çalışma adı'), 'Gain çalışması')
  await app.user.click(within(dialog).getByRole('button', { name: 'Kaydet' }))
  const works = screen.getByRole('navigation', { name: 'Kendi çalışmalarım' })
  expect(within(works).getByRole('link', { name: /Gain çalışması/ })).toBeInTheDocument()
  expect(app.router.state.location.pathname).toMatch(/^\/w\//)
  expect(await screen.findByRole('tab', { name: 'IEM 1' })).toBeInTheDocument()
})

it('project workspace shows autosave state, no Kaydet button', async () => {
  const app = await renderApp('/')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}`)
  expect(await screen.findByText('Otomatik kaydediliyor')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Kaydet' })).toBeNull()
})

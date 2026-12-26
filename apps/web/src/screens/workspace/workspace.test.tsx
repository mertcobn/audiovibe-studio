import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { vi } from 'vitest'
import { idOf, renderApp } from '../../test/renderApp'
import { fitScale } from '../../ui/FitFrame'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const REHEARSAL = 'Cumartesi provası'

// The device panels load together on first use; on a busy CI machine that takes longer than findBy's 5 s.
beforeAll(async () => { await import('./deviceViews') }, 60_000)

it('fitScale fits the console canvas inside the box', () => {
  expect(fitScale(1273, 1000, 2546, 1300)).toBeCloseTo(0.5)
  expect(fitScale(2546, 650, 2546, 1300)).toBeCloseTo(0.5)
  expect(fitScale(0, 0, 2546, 1300)).toBe(0)
})

it('tabs follow devices and + Cihaz adds a tab', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  const tabs = await screen.findByRole('tablist')
  // speakers and in-ears live on the Sahne tab, which always comes first
  expect(within(tabs).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Sahne', 'CL5 1', 'Rio3224-D 1', '+ Cihaz'])
  await app.user.click(within(tabs).getByRole('tab', { name: '+ Cihaz' }))
  expect(screen.queryByRole('button', { name: 'Wedge ekle' })).toBeNull()
  await app.user.click(screen.getByRole('button', { name: 'Yamaha Rio3224-D2 ekle' }))
  expect(screen.getByRole('tab', { name: 'Rio3224-D2 1' })).toHaveAttribute('aria-selected', 'false')
  expect(screen.getByRole('tab', { name: '+ Cihaz' })).toHaveAttribute('aria-selected', 'true')
})

it('splitter tab: its own drawing, a fullscreen button; the rear has the B outputs and GND LIFT, kept with the project', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, 'Festival B sahnesi')
  await app.router.navigate(`/w/${id}?tab=splitter-1`)
  expect(await screen.findByRole('img', { name: /· Analog splitter 32$/ })).toBeInTheDocument()
  expect(document.querySelector('[data-jack="IN1"]')).not.toBeNull()
  expect(document.querySelector('[data-jack="B1"]')).toBeNull()
  await app.user.click(screen.getByRole('button', { name: 'Arka panel' }))
  await waitFor(() => expect(document.querySelector('[data-jack="B1"]')).not.toBeNull())
  await app.user.click(document.querySelector('[data-control="lift4"]')!)
  const saved = app.store.getState().workspaces.find((w) => w.id === id)!.deviceState?.['splitter-1'] as { lift: boolean[] }
  expect(saved.lift[3]).toBe(true)
  await app.user.click(screen.getByRole('button', { name: 'Ön panel' }))
  const request = vi.fn().mockResolvedValue(undefined)
  HTMLElement.prototype.requestFullscreen = request
  await app.user.click(screen.getByRole('button', { name: 'Tam ekran' }))
  expect(request).toHaveBeenCalled()
})

it('Rio tab is its own device view like CL5, not a jack grid in the panel', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  expect(await screen.findByRole('img', { name: 'Rio3224-D 1 · Rio3224-D' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tam ekran' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'OUT 1' })).toBeNull()
})

it('from IEM 1 L pick Rio OUT 1, then R from OUT 2: both cables on the stage', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, REHEARSAL)
  // an old address of a device without a tab opens the Sahne tab
  await app.router.navigate(`/w/${id}?tab=iem-1`)
  expect(await screen.findByRole('tab', { name: 'Sahne' })).toHaveAttribute('aria-selected', 'true')
  await app.user.click(await screen.findByRole('button', { name: 'IEM 1 L' }))
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 1' }))
  await app.user.click(screen.getByRole('button', { name: 'IEM 1 R' }))
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D 1 OUT 2' }))
  expect(app.store.getState().workspaces.find((w) => w.id === id)!.cables).toEqual(
    expect.arrayContaining([{ from: 'rio3224d-1:OUT1', to: 'iem-1:L' }, { from: 'rio3224d-1:OUT2', to: 'iem-1:R' }]),
  )
})

it('a used jack shows its plug', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=stage`)
  expect(await screen.findByRole('button', { name: 'Rio3224-D3 1 OUT 1' })).toHaveAttribute('data-used')
  expect(screen.getByRole('button', { name: 'Rio3224-D3 1 OUT 6' })).not.toHaveAttribute('data-used')
})

it('pressing a used jack pulls its cable out', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, CONCERT)
  await app.router.navigate(`/w/${id}?tab=stage`)
  await app.user.click(await screen.findByRole('button', { name: 'Rio3224-D3 1 OUT 1' }))
  expect(app.store.getState().workspaces.find((w) => w.id === id)!.cables.some((c) => c.to === 'iem-1:L')).toBe(false)
})

it('panel has no explanatory copy: no hints, no placeholders', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}?tab=stage`)
  await app.user.click(await screen.findByRole('button', { name: 'IEM 2 L' }))
  expect(screen.queryByText(/Nereye bağlansın|Nereden gelsin|Bir jaka tıkla|Dinlemek/)).toBeNull()
  await app.router.navigate('/new')
  expect(await screen.findByLabelText('Proje adı')).not.toHaveAttribute('placeholder')
  expect(screen.getByLabelText('Notlar')).not.toHaveAttribute('placeholder')
})

it('rename a stage device: double-click its name', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, CONCERT)
  await app.router.navigate(`/w/${id}?tab=stage`)
  await app.user.dblClick(await screen.findByText('Wedge 1'))
  const name = await screen.findByRole('textbox', { name: 'Cihaz adı' })
  await app.user.clear(name)
  await app.user.type(name, 'Davul monitörü{Enter}')
  expect(await screen.findByRole('button', { name: 'Davul monitörü dinle' })).toBeInTheDocument()
})

it('leave unsaved work asks', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  const dialog = screen.getByRole('dialog', { name: 'Değişiklikler kaydedilsin mi?' })
  await app.user.click(within(dialog).getByRole('button', { name: 'Vazgeç' }))
  expect(app.router.state.location.pathname).toBe('/blank')
  expect(screen.getByRole('tab', { name: 'CL5 1' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kaydetmeden çık' }))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/^\/p\//))
  expect(app.store.getState().draft).toBeNull()
})

it('leave unsaved work: Kaydet ve çık asks the name of a new page, saves it and goes on', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  const dialog = screen.getByRole('dialog')
  await app.user.type(within(dialog).getByLabelText('Çalışma adı'), 'Gain çalışması')
  await app.user.click(within(dialog).getByRole('button', { name: 'Kaydet ve çık' }))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/^\/p\//))
  const works = screen.getByRole('navigation', { name: 'Kendi çalışmalarım' })
  expect(within(works).getByRole('link', { name: /Gain çalışması/ })).toBeInTheDocument()
  expect(app.store.getState().draft).toBeNull()
})

it('leave a saved work with changes: Kaydet ve çık keeps its name and the changes', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, 'Matrix denemesi')
  const before = app.store.getState().workspaces.find((w) => w.id === id)!.devices.length
  await act(() => app.router.navigate(`/w/${id}?tab=add`))
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  await app.user.click(screen.getByRole('link', { name: new RegExp(CONCERT) }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('textbox')).toBeNull()
  await app.user.click(within(dialog).getByRole('button', { name: 'Kaydet ve çık' }))
  await waitFor(() => expect(app.router.state.location.pathname).toMatch(/^\/p\//))
  const ws = app.store.getState().workspaces.find((w) => w.id === id)!
  expect(ws.name).toBe('Matrix denemesi')
  expect(ws.devices).toHaveLength(before + 1)
})

it('save blank page moves it to Kendi çalışmalarım', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('tab', { name: 'Sahne' }))
  await app.user.click(await screen.findByRole('button', { name: 'IEM ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Kaydet' }))
  const dialog = screen.getByRole('dialog')
  await app.user.type(within(dialog).getByLabelText('Çalışma adı'), 'Gain çalışması')
  await app.user.click(within(dialog).getByRole('button', { name: 'Kaydet' }))
  const works = screen.getByRole('navigation', { name: 'Kendi çalışmalarım' })
  expect(within(works).getByRole('link', { name: /Gain çalışması/ })).toBeInTheDocument()
  expect(app.router.state.location.pathname).toMatch(/^\/w\//)
  await app.user.click(await screen.findByRole('tab', { name: 'Sahne' }))
  expect(await screen.findByRole('button', { name: 'IEM 1 dinle' })).toBeInTheDocument()
}, 15_000) // the Sahne tab loads lazily

it('project workspace shows autosave state, no Kaydet button', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, CONCERT)}`)
  expect(await screen.findByText('Kaydedildi')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Kaydet' })).toBeNull()
  // Kullanıcı testi (13 Aralık 2026): yazı kaydın bittiğini düşündürüyordu; kayıt sürerken "Kaydediliyor"
  act(() => app.store.getState().update(idOf(app, CONCERT), (w) => ({ ...w, notes: 'x' })))
  expect(screen.getByText('Kaydediliyor…')).toBeInTheDocument()
  expect(await screen.findByText('Kaydedildi', {}, { timeout: 3000 })).toBeInTheDocument()
})

it('leaving one saved work for another without saving opens the other', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('button', { name: 'Kaydet' }))
  await app.user.type(within(screen.getByRole('dialog')).getByLabelText('Çalışma adı'), 'Gain çalışması')
  await app.user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Kaydet' }))
  // the save ends on the new work's page: wait for it, or our navigation races the save's own (CI, 19 Dec 2026)
  expect(await screen.findByRole('heading', { name: 'Gain çalışması' }, { timeout: 15000 })).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await act(() => app.router.navigate(`/w/${idOf(app, 'Matrix denemesi')}?tab=add`))
  await screen.findByRole('heading', { name: 'Matrix denemesi' }, { timeout: 15000 })
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  expect(app.store.getState().draftDirty).toBe(true)
  const works = screen.getByRole('navigation', { name: 'Kendi çalışmalarım' })
  await app.user.click(within(works).getByRole('link', { name: /Gain çalışması/ }))
  await app.user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Kaydetmeden çık' }))
  expect(await screen.findByRole('heading', { name: 'Gain çalışması' }, { timeout: 15000 })).toBeInTheDocument()
  expect(await screen.findByRole('tab', { name: 'Rio3224-D 1' })).toBeInTheDocument()
}, 45_000) // many clicks and lazy pages: under the full suite on CI the heading once took over 5 s (19 Dec 2026)

it('blank page can remove a device and its cables', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('tab', { name: 'Rio3224-D 1' }))
  expect(app.router.state.location.search).toBe('?tab=rio3224d-1')
  await app.user.click(screen.getByRole('button', { name: 'Rio3224-D 1 çıkar' }))
  await app.user.click(within(screen.getByRole('dialog', { name: 'Rio3224-D 1 çıkarılsın mı?' })).getByRole('button', { name: 'Çıkar' }))
  expect(screen.queryByRole('tab', { name: 'Rio3224-D 1' })).toBeNull()
  // adres eski sekmeyi tutmaz: sonra eklenen IEM 1 kendiliğinden açılmasın
  expect(app.router.state.location.search).toBe('')
  expect(app.store.getState().draft?.devices.map((d) => d.id)).toEqual(['cl5-1'])
})

it('saved work can be exported and deleted from its header', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, 'Matrix denemesi')
  await app.router.navigate(`/w/${id}`)
  expect(await screen.findByRole('button', { name: 'Dışa aktar' })).toBeInTheDocument()
  await app.user.click(screen.getByRole('button', { name: 'Sil' }))
  await app.user.click(within(screen.getByRole('dialog', { name: 'Çalışma silinsin mi?' })).getByRole('button', { name: 'Sil' }))
  expect(app.store.getState().workspaces.some((w) => w.id === id)).toBe(false)
  expect(app.router.state.location.pathname).toBe('/panel')
})

const tabNames = () => within(screen.getByRole('tablist')).getAllByRole('tab').map((t) => t.textContent)

it('adding from + Cihaz stays on the add tab so many devices can be added in a row', async () => {
  const app = await renderApp('/blank')
  await app.user.click(await screen.findByRole('button', { name: 'Yamaha CL5 ekle' }))
  await app.user.click(within(screen.getByRole('group', { name: 'Ses kaynağı' })).getByRole('button', { name: 'Sessiz' }))
  await app.user.click(screen.getByRole('tab', { name: '+ Cihaz' }))
  await app.user.click(screen.getByRole('button', { name: 'Yamaha Rio3224-D ekle' }))
  await app.user.click(screen.getByRole('button', { name: 'Yamaha CL5 ekle' }))
  expect(screen.getByRole('tab', { name: '+ Cihaz' })).toHaveAttribute('aria-selected', 'true')
  expect(tabNames()).toEqual(['Sahne', 'CL5 1FOH', 'Rio3224-D 1', 'CL5 2MON', '+ Cihaz'])
})

it('right-click a tab to rename it', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  fireEvent.contextMenu(await screen.findByRole('tab', { name: 'Rio3224-D 1' }))
  await app.user.click(within(screen.getByRole('menu')).getByRole('menuitem', { name: 'Adını değiştir' }))
  const input = screen.getByRole('textbox', { name: 'Sekme adı' })
  await app.user.clear(input)
  await app.user.type(input, 'Vokal monitörü{Enter}')
  expect(screen.getByRole('tab', { name: 'Vokal monitörü' })).toBeInTheDocument()
  expect(screen.queryByRole('menu')).toBeNull()
})

it('right-click menu moves a tab left and right', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  fireEvent.contextMenu(await screen.findByRole('tab', { name: 'Rio3224-D 1' }))
  await app.user.click(screen.getByRole('menuitem', { name: 'Sola taşı' }))
  expect(tabNames()).toEqual(['Sahne', 'Rio3224-D 1', 'CL5 1', '+ Cihaz'])
  fireEvent.contextMenu(screen.getByRole('tab', { name: 'Rio3224-D 1' }))
  expect(screen.getByRole('menuitem', { name: 'Sola taşı' })).toBeDisabled()
  await app.user.click(screen.getByRole('menuitem', { name: 'Sağa taşı' }))
  expect(tabNames()).toEqual(['Sahne', 'CL5 1', 'Rio3224-D 1', '+ Cihaz'])
})

it('drag a tab onto another to reorder', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}`)
  const data = new Map<string, string>()
  const dataTransfer = { setData: (k: string, v: string) => data.set(k, v), getData: (k: string) => data.get(k) ?? '', effectAllowed: '', dropEffect: '' }
  fireEvent.dragStart(await screen.findByRole('tab', { name: 'Rio3224-D 1' }), { dataTransfer })
  fireEvent.dragOver(screen.getByRole('tab', { name: 'CL5 1' }), { dataTransfer })
  fireEvent.drop(screen.getByRole('tab', { name: 'CL5 1' }), { dataTransfer })
  expect(tabNames()).toEqual(['Sahne', 'Rio3224-D 1', 'CL5 1', '+ Cihaz'])
})

it('audio source: three sources or Sessiz, band is not equipment; DAW can be chosen (13 Dec 2026)', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, REHEARSAL)
  await app.router.navigate(`/p/${id}/equipment`)
  const group = await screen.findByRole('group', { name: 'Ses kaynağı' })
  const options = within(group).getAllByRole('button')
  expect(options.map((o) => o.textContent)).toEqual(['Sitenin sesleri', 'DAW', 'Yüklediğim sesler', 'Sessiz'])
  const daw = within(group).getByRole('button', { name: /DAW/ })
  expect(daw).toBeEnabled()
  await app.user.click(daw)
  expect(daw).toHaveAttribute('aria-pressed', 'true')
  expect(app.store.getState().workspaces.find((w) => w.id === id)?.sources).toEqual(['daw'])
  expect(screen.queryByRole('button', { name: /Band/ })).toBeNull()
})

it('blank page picks its audio source on the + Cihaz tab', async () => {
  const app = await renderApp('/blank')
  const group = await screen.findByRole('group', { name: 'Ses kaynağı' })
  await app.user.click(within(group).getByRole('button', { name: 'Sitenin sesleri' }))
  expect(app.store.getState().draft?.sources).toEqual(['builtin'])
  expect(app.store.getState().draftDirty).toBe(true)
})

it('fullscreen: pinch / Ctrl + wheel zooms, the % pill fits back; a plain wheel pans only when zoomed', async () => {
  const app = await renderApp('/panel')
  await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
  const enter = await screen.findByRole('button', { name: 'Tam ekran' })
  const frame = enter.parentElement!.parentElement! // the buttons sit in a row at the bottom right of the frame
  const pill = () => screen.queryByRole('button', { name: 'Sığdır' })
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => frame })
  fireEvent(document, new Event('fullscreenchange'))
  await screen.findByRole('button', { name: 'Tam ekrandan çık' })
  expect(pill()).toBeNull()
  // Fitted: a plain wheel is the device's (not cancelled).
  expect(fireEvent.wheel(frame, { deltaY: -100 })).toBe(true)
  expect(pill()).toBeNull()
  // Pinch arrives as Ctrl + wheel.
  expect(fireEvent.wheel(frame, { deltaY: -20, ctrlKey: true })).toBe(false)
  expect(pill()).not.toBeNull()
  const shown = pill()!.textContent
  expect(shown).toMatch(/^%1\d\d$/)
  // Zoomed: a plain wheel pans, the zoom stays.
  expect(fireEvent.wheel(frame, { deltaY: 50 })).toBe(false)
  expect(pill()).toHaveTextContent(shown!)
  // Over a fader or knob two fingers turn it: the control gets the wheel, the page does not scroll.
  const knob = document.createElement('div')
  knob.setAttribute('data-wheel', '')
  frame.appendChild(knob)
  let turned = 0
  knob.addEventListener('wheel', () => turned++)
  expect(fireEvent.wheel(knob, { deltaY: 50 })).toBe(false)
  expect(turned).toBe(1)
  knob.remove()
  fireEvent.keyDown(window, { key: '+', ctrlKey: true })
  expect(pill()).not.toHaveTextContent(shown!)
  await app.user.click(pill()!)
  expect(pill()).toBeNull()
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => null })
  fireEvent(document, new Event('fullscreenchange'))
  expect(pill()).toBeNull()
})

describe('fullscreen across tabs', () => {
  const setFull = (el: Element | null) => {
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el })
    fireEvent(document, new Event('fullscreenchange'))
  }
  afterEach(() => setFull(null))
  /** jsdom has no Fullscreen API: record which element asks for it. */
  const fakeRequest = (asked: Element[]) => {
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true, value(this: HTMLElement) { asked.push(this); return Promise.resolve() },
    })
    return () => Reflect.deleteProperty(HTMLElement.prototype, 'requestFullscreen')
  }

  it('the Sahne tab has a fullscreen button; the whole tab area goes fullscreen', async () => {
    const app = await renderApp('/panel')
    await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=stage`)
    await screen.findByRole('group', { name: 'Sahne' })
    const asked: Element[] = []
    const spy = fakeRequest(asked)
    await app.user.click(screen.getByRole('button', { name: 'Tam ekran' }))
    expect(asked).toEqual([screen.getByRole('tabpanel')])
    setFull(screen.getByRole('tabpanel'))
    expect(await screen.findByRole('button', { name: 'Tam ekrandan çık' })).toBeInTheDocument()
    spy()
  })

  it('iPhone (no Fullscreen API): the tab area covers the page instead, and the same button brings it back', async () => {
    const app = await renderApp('/panel')
    await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
    await app.user.click(await screen.findByRole('button', { name: 'Tam ekran' }))
    const panel = screen.getByRole('tabpanel')
    expect(panel).toHaveAttribute('data-pseudo-full')
    expect(screen.getByRole('tab', { name: 'Sahne' })).toBeInTheDocument()
    await app.user.click(await screen.findByRole('button', { name: 'Tam ekrandan çık' }))
    expect(panel).not.toHaveAttribute('data-pseudo-full')
    expect(screen.getByRole('button', { name: 'Tam ekran' })).toBeInTheDocument()
  })

  it('a device view goes fullscreen with the whole tab area too, so switching tabs stays fullscreen', async () => {
    const app = await renderApp('/panel')
    await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=rio3224d-1`)
    const asked: Element[] = []
    const spy = fakeRequest(asked)
    await app.user.click(await screen.findByRole('button', { name: 'Tam ekran' }))
    expect(asked).toEqual([screen.getByRole('tabpanel')])
    spy()
  })

  it('in fullscreen the left/right arrows go through the tabs; not on a slider, not outside fullscreen', async () => {
    const app = await renderApp('/panel')
    await app.router.navigate(`/w/${idOf(app, REHEARSAL)}?tab=stage`)
    await screen.findByRole('group', { name: 'Sahne' })
    const selected = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true')?.textContent
    // not fullscreen: nothing happens
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(selected()).toBe('Sahne')
    setFull(screen.getByRole('tabpanel'))
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    await waitFor(() => expect(selected()).toBe('CL5 1'))
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    await waitFor(() => expect(selected()).toBe('Rio3224-D 1'))
    // the last one wraps round to Sahne (+ Cihaz is skipped)
    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    await waitFor(() => expect(selected()).toBe('Sahne'))
    fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
    await waitFor(() => expect(selected()).toBe('Rio3224-D 1'))
    // a fader or knob keeps its arrows
    const knob = document.createElement('div')
    knob.setAttribute('role', 'slider')
    knob.tabIndex = 0
    screen.getByRole('tabpanel').appendChild(knob)
    fireEvent.keyDown(knob, { key: 'ArrowLeft' })
    // a control that used the key itself (Rio front panel) keeps it too
    const used = document.createElement('div')
    screen.getByRole('tabpanel').appendChild(used)
    used.addEventListener('keydown', (e) => e.preventDefault())
    fireEvent.keyDown(used, { key: 'ArrowLeft' })
    fireEvent.keyDown(document.body, { key: 'ArrowLeft', shiftKey: true })
    await new Promise((r) => setTimeout(r, 30))
    expect(selected()).toBe('Rio3224-D 1')
    knob.remove()
    used.remove()
  })
})

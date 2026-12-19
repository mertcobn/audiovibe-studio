// Gezinme (Mert, 19 Aralık 2026): MacBook'ta yana iki parmak sayfayı geri götürmesin; fare ve klavye için
// − / + düğmeleri, küçük harita, Shift + oklar ve boşluk + sürükleme.
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FitFrame } from './FitFrame'

beforeAll(() => {
  // jsdom lays nothing out: the frame is 1000 × 500
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1000 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 500 })
})
afterEach(cleanup)

function mount() {
  const r = render(<FitFrame width={2000} height={1000}><div data-testid="dev" /></FitFrame>)
  const frame = r.container.firstElementChild as HTMLElement
  const content = screen.getByTestId('dev').parentElement as HTMLElement
  return { frame, content }
}
const shift = (t: string) => /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(t)!.slice(1).map(Number)
const settle = () => act(() => new Promise((r) => setTimeout(r, 400)))

describe('FitFrame navigation', () => {
  it('two fingers sideways never reach the browser (no "back"), vertical scroll still scrolls the page', () => {
    const { frame } = mount()
    expect(fireEvent.wheel(frame, { deltaX: -60, deltaY: 2 })).toBe(false) // default prevented
    expect(fireEvent.wheel(frame, { deltaX: 0, deltaY: 60 })).toBe(true)
  })

  it('pinch (Ctrl + wheel) zooms the device, not the page, also outside full screen', () => {
    const { frame } = mount()
    expect(fireEvent.wheel(frame, { deltaY: -20, ctrlKey: true, clientX: 500, clientY: 250 })).toBe(false)
    expect(screen.getByRole('button', { name: 'Sığdır' }).textContent).toMatch(/%1\d\d/)
  })

  it('+ zooms in, − zooms out, the percentage fits again; the navigator shows only while zoomed', async () => {
    mount()
    expect(screen.queryByRole('slider', { name: /Görünen kısım/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Yakınlaştır' }))
    expect(screen.getByRole('button', { name: 'Sığdır' }).textContent).toBe('%125')
    expect(screen.getByRole('slider', { name: /Görünen kısım/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Yakınlaştır' }))
    fireEvent.click(screen.getByRole('button', { name: 'Uzaklaştır' }))
    expect(screen.getByRole('button', { name: 'Sığdır' }).textContent).toBe('%125')
    fireEvent.click(screen.getByRole('button', { name: 'Sığdır' }))
    expect(screen.queryByRole('button', { name: 'Sığdır' })).toBeNull()
  })

  it('Shift + arrows, the navigator and space + drag move the zoomed view', async () => {
    const { frame, content } = mount()
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getByRole('button', { name: 'Yakınlaştır' }))
    await settle()
    const [x0] = shift(content.style.transform)
    fireEvent.pointerEnter(frame)
    fireEvent.keyDown(window, { key: 'ArrowLeft', shiftKey: true })
    await settle()
    const [x1] = shift(content.style.transform)
    expect(x1).toBeGreaterThan(x0)
    // the navigator: a press at its right edge shows the right end
    const nav = screen.getByRole('slider', { name: /Görünen kısım/ })
    nav.getBoundingClientRect = () => ({ left: 0, top: 0, width: 84, height: 42, right: 84, bottom: 42, x: 0, y: 0, toJSON: () => ({}) })
    fireEvent.pointerDown(nav, { button: 0, clientX: 84, clientY: 21, pointerId: 1 })
    fireEvent.pointerUp(nav, { pointerId: 1 })
    const [x2] = shift(content.style.transform)
    expect(x2).toBeLessThan(x0)
    // space + drag to the right
    fireEvent.keyDown(window, { key: ' ' })
    fireEvent.pointerDown(frame, { button: 0, clientX: 100, clientY: 100, pointerId: 2 })
    fireEvent.pointerMove(frame, { clientX: 300, clientY: 100, pointerId: 2 })
    fireEvent.pointerUp(frame, { pointerId: 2 })
    fireEvent.keyUp(window, { key: ' ' })
    const [x3] = shift(content.style.transform)
    expect(x3).toBeCloseTo(x2 + 200, 0)
  })
})

// @vitest-environment jsdom
// Fader yalnız kafasından tutulur (Mert, 10 Aralık 2026): raya dokunmak, raya tıklamak ve ray
// üstünde tekerlek/iki parmak fader'ı oynatmaz; yakınlaştırılmış görüntü oradan kaydırılabilsin.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { Fader } from './controls'

const HEIGHT = 300

beforeAll(() => {
  // jsdom lays nothing out: the track sits at the top-left at its own size
  Element.prototype.getBoundingClientRect = function () {
    const h = this.classList.contains('fader-track') ? HEIGHT : 0
    return { x: 0, y: 0, top: 0, left: 0, right: 28, bottom: h, width: 28, height: h, toJSON: () => ({}) } as DOMRect
  }
  Element.prototype.setPointerCapture = () => {}
})
afterEach(cleanup)

function mount(step = 0) {
  const onChange = vi.fn()
  const { container } = render(<Fader step={step} height={HEIGHT} onChange={onChange} />)
  const track = container.querySelector('.fader-track') as HTMLElement
  const cap = container.querySelector('.fader-cap') as HTMLElement
  return { onChange, track, cap }
}

describe('Fader is held only by its cap', () => {
  it('pressing and dragging on the rail does not move it', () => {
    const { onChange, track } = mount(0)
    fireEvent.pointerDown(track, { clientY: 50, pointerId: 1 })
    fireEvent.pointerMove(track, { clientY: 20, pointerId: 1 })
    fireEvent.pointerUp(track, { clientY: 20, pointerId: 1 })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('the wheel over the rail leaves it alone and lets the view scroll', () => {
    const { onChange, track } = mount(0)
    fireEvent.wheel(track, { deltaY: -100 })
    expect(onChange).not.toHaveBeenCalled()
    expect(track.closest('[data-wheel]')).toBeNull()
  })

  it('the rail lets touch gestures through; the cap does not', () => {
    const { track, cap } = mount(0)
    expect(track.style.touchAction).not.toBe('none')
    expect(cap.style.touchAction).toBe('none')
  })

  it('dragging the cap moves it', () => {
    const { onChange, cap } = mount(0)
    // step 0: the cap is at the bottom (top = travel = 266)
    fireEvent.pointerDown(cap, { clientY: 280, pointerId: 1 })
    fireEvent.pointerMove(cap, { clientY: 180, pointerId: 1 })
    expect(onChange).toHaveBeenCalled()
    expect(onChange.mock.lastCall![0]).toBeGreaterThan(0)
  })

  it('the wheel over the cap moves it', () => {
    const { onChange, cap } = mount(0)
    expect(cap.hasAttribute('data-wheel')).toBe(true)
    fireEvent.wheel(cap, { deltaY: -100 })
    expect(onChange.mock.lastCall![0]).toBeGreaterThan(0)
  })
})

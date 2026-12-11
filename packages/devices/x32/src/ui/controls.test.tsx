import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Encoder, Fader, Knob } from './controls'

afterEach(cleanup)

// jsdom has no pointer capture: the knob must not depend on it
const knob = (onChange = vi.fn(), value = 0) => {
  render(<Knob x={100} y={100} value={value} min={0} max={100} step={1} aria="K" onChange={onChange} />)
  return { el: screen.getByRole('slider', { name: 'K' }), onChange }
}
const down = (el: Element, y = 300) => fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientY: y })
const move = (el: Element, y: number, buttons = 1) => fireEvent.pointerMove(el, { pointerId: 1, pointerType: 'mouse', buttons, clientY: y })

describe('X32 knob: held and dragged, it stops when let go', () => {
  it('turns while the button is held', () => {
    const { el, onChange } = knob()
    down(el)
    move(el, 280)
    expect(onChange).toHaveBeenLastCalledWith(10)
  })

  it('a move with no button held ends the drag (the release went elsewhere)', () => {
    const { el, onChange } = knob()
    down(el)
    move(el, 290)
    onChange.mockClear()
    move(el, 200, 0)
    move(el, 150, 0)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('losing the pointer capture ends the drag', () => {
    const { el, onChange } = knob()
    down(el)
    fireEvent(el, new Event('lostpointercapture', { bubbles: true }))
    move(el, 200)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('a release anywhere in the window ends the drag', () => {
    const { el, onChange } = knob()
    down(el)
    fireEvent.pointerUp(window, { pointerId: 1 })
    move(el, 200)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('the right button does not grab it', () => {
    const { el, onChange } = knob()
    fireEvent.pointerDown(el, { pointerId: 1, pointerType: 'mouse', button: 2, buttons: 2, clientY: 300 })
    move(el, 200, 2)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('takes the wheel (also over a zoomed view) and touch does not scroll the page', () => {
    const { el, onChange } = knob(vi.fn(), 50)
    expect(el.hasAttribute('data-wheel')).toBe(true)
    expect((el as HTMLElement).style.touchAction).toBe('none')
    fireEvent.wheel(el, { deltaY: -100, deltaMode: 0 })
    expect(onChange.mock.calls.at(-1)![0]).toBeGreaterThan(50)
    // small touchpad deltas add up instead of rounding away
    cleanup()
    const fresh = knob(vi.fn(), 50)
    for (let k = 0; k < 20; k++) fireEvent.wheel(fresh.el, { deltaY: 3, deltaMode: 0 })
    expect(fresh.onChange).toHaveBeenCalled()
    expect(fresh.onChange.mock.calls.at(-1)![0]).toBeLessThan(50)
  })
})

describe('X32 encoder and fader: same release rules', () => {
  it('encoder: a move with no button held does not turn it', () => {
    const onTurn = vi.fn()
    render(<Encoder x={100} y={100} aria="E" onTurn={onTurn} />)
    const el = screen.getByRole('button', { name: 'E' })
    down(el)
    move(el, 200, 0)
    expect(onTurn).not.toHaveBeenCalled()
    fireEvent.pointerUp(el, { pointerId: 1 })
  })

  it('encoder: touchpad wheel deltas add up to detents', () => {
    const onTurn = vi.fn()
    render(<Encoder x={100} y={100} aria="E" onTurn={onTurn} />)
    const el = screen.getByRole('button', { name: 'E' })
    expect(el.hasAttribute('data-wheel')).toBe(true)
    fireEvent.wheel(el, { deltaY: -4, deltaMode: 0 })
    expect(onTurn).not.toHaveBeenCalled()
    fireEvent.wheel(el, { deltaY: -100, deltaMode: 0 })
    expect(onTurn).toHaveBeenCalledWith(2)
  })

  it('fader: a move with no button held does not move it', () => {
    const onChange = vi.fn()
    render(<Fader x={100} y={0} h={300} db={0} aria="F" onChange={onChange} />)
    const el = screen.getByRole('slider', { name: 'F' })
    down(el)
    move(el, 200, 0)
    expect(onChange).not.toHaveBeenCalled()
  })
})

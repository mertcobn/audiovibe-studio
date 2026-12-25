// @vitest-environment jsdom
// [SEL] held with one mouse button: slide to another [SEL] or to a fader cap (RM p78-80, p96).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { Encoder, Fader, Key } from './controls'

beforeAll(() => {
  Element.prototype.setPointerCapture = () => {}
  Element.prototype.getBoundingClientRect = function () {
    return { x: 0, y: 0, top: 0, left: 0, right: 28, bottom: 300, width: 28, height: 300, toJSON: () => ({}) } as DOMRect
  }
})
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  fireEvent.pointerUp(window)
  vi.useRealTimers()
  cleanup()
})

function mount() {
  const log: string[] = []
  const say = (x: string) => () => void log.push(x)
  const { container } = render(
    <>
      <Key label="A" led="sel" className="a" onPress={say('A')} onDown={say('A down')} onUp={say('A up')} />
      <Key label="B" led="sel" className="b" onPress={say('B')} onDown={say('B down')} onUp={say('B up')} />
      <Key label="ON" led="on" className="on" onPress={say('ON')} />
      <Fader step={500} height={300} onChange={(v) => log.push(`fader ${Math.round(v)}`)} onTouch={say('touch')} />
    </>,
  )
  const q = (c: string) => container.querySelector(c) as HTMLElement
  return { log, a: q('.a'), b: q('.b'), on: q('.on'), cap: q('.fader-cap') }
}
const up = (el: HTMLElement) => fireEvent.pointerUp(el, { bubbles: true })

describe('[SEL] held', () => {
  it('released over another [SEL] after a hold: that key is pressed while the first is held', () => {
    const { log, a, b } = mount()
    fireEvent.pointerDown(a)
    vi.advanceTimersByTime(400)
    up(b)
    expect(log).toEqual(['A down', 'B', 'A up'])
  })
  it('a quick slide presses nothing', () => {
    const { log, a, b } = mount()
    fireEvent.pointerDown(a)
    vi.advanceTimersByTime(100)
    up(b)
    expect(log).toEqual(['A down', 'A up'])
  })
  it('never presses an [ON] key', () => {
    const { log, a, on } = mount()
    fireEvent.pointerDown(a)
    vi.advanceTimersByTime(400)
    up(on)
    expect(log).toEqual(['A down', 'A up'])
  })
  it('two fingers: the second [SEL] pressed and released while the first stays held', () => {
    const { log, a, b } = mount()
    fireEvent.pointerDown(a, { pointerId: 1 })
    fireEvent.pointerDown(b, { pointerId: 2 })
    fireEvent.pointerUp(b, { pointerId: 2 })
    expect(log).toEqual(['A down', 'B down', 'B up', 'B'])
    fireEvent.pointerUp(a, { pointerId: 1 })
    expect(log.slice(4)).toEqual(['A up', 'A'])
  })
  it('slid onto a fader cap after a hold: the fader is touched and moves with the pointer', () => {
    const { log, a, cap } = mount()
    fireEvent.pointerDown(a)
    vi.advanceTimersByTime(400)
    fireEvent.pointerEnter(cap, { clientY: 150, buttons: 1 })
    expect(log).toEqual(['A down', 'touch'])
    fireEvent.pointerMove(cap, { clientY: 100, buttons: 1 })
    expect(log[2]).toMatch(/^fader [6-9]\d\d$/)
  })
  it('without a held [SEL] the pointer passes over the cap', () => {
    const { log, cap } = mount()
    fireEvent.pointerEnter(cap, { clientY: 150, buttons: 1 })
    fireEvent.pointerMove(cap, { clientY: 100, buttons: 1 })
    expect(log).toEqual([])
  })
})

it('held for a while, then released over a send knob: that knob is pressed; another knob is not', () => {
  const log: string[] = []
  const { container } = render(
    <>
      <Key label="A" led="sel" className="a" onPress={() => log.push('A')} onDown={() => {}} onUp={() => {}} />
      <Encoder className="send" onPress={() => log.push('send')} takesSel />
      <Encoder className="gain" onPress={() => log.push('gain')} />
    </>,
  )
  const key = container.querySelector('.a') as HTMLElement
  const slide = (to: string) => {
    fireEvent.pointerDown(key, { pointerId: 1 })
    vi.advanceTimersByTime(400)
    fireEvent.pointerUp(container.querySelector(`.${to} .encoder`)!, { pointerId: 1 })
    fireEvent.pointerUp(window, { pointerId: 1 })
  }
  slide('gain')
  expect(log).not.toContain('gain')
  slide('send')
  expect(log).toContain('send')
})

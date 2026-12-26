// @vitest-environment jsdom
// Two controls pressed together: EQ [Q]+[GAIN] (OM p12), SCENE MEMORY [INC]+[DEC] (RM p87).
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { Encoder, Key } from './controls'

let over: Element | null = null
beforeAll(() => {
  Element.prototype.setPointerCapture = () => {}
  document.elementFromPoint = () => over
})
beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  fireEvent.pointerUp(window)
  vi.useRealTimers()
  cleanup()
  over = null
})

function knobs() {
  const log: string[] = []
  const { container } = render(
    <>
      {['q', 'gain'].map((n) => <Encoder key={n} className={n} chord="eq0" onTurn={(d) => log.push(`${n} ${d}`)} onPress={() => log.push(n)} onChord={() => log.push('both')} />)}
      <Encoder className="other" chord="eq1" onPress={() => log.push('other')} onChord={() => log.push('other both')} />
    </>,
  )
  return { log, q: container.querySelector('.q')!, gain: container.querySelector('.gain')!, other: container.querySelector('.other')! }
}
function keys() {
  const log: string[] = []
  const { container } = render(
    <>
      {['inc', 'dec'].map((n) => <Key key={n} className={n} repeat chord="scene" onPress={() => log.push(n)} onChord={() => log.push('both')} />)}
    </>,
  )
  return { log, inc: container.querySelector('.inc')!, dec: container.querySelector('.dec')! }
}

describe('two knobs together', () => {
  it('two fingers: the second press acts once, neither knob is pressed by itself', () => {
    const { log, q, gain } = knobs()
    fireEvent.pointerDown(q, { pointerId: 1 })
    fireEvent.pointerDown(gain, { pointerId: 2 })
    fireEvent.pointerUp(q, { pointerId: 1 })
    fireEvent.pointerUp(gain, { pointerId: 2 })
    expect(log).toEqual(['both'])
  })
  it('one mouse: pressed on one, slid sideways and released over the other', () => {
    const { log, q, gain } = knobs()
    fireEvent.pointerDown(q, { clientX: 0, clientY: 0 })
    fireEvent.pointerMove(q, { clientX: 40, clientY: 2 })
    fireEvent.pointerMove(q, { clientX: 100, clientY: 30 })
    over = gain
    fireEvent.pointerUp(q, { clientX: 100, clientY: 30 })
    expect(log).toEqual(['both'])
  })
  it('a knob of another band does nothing with it', () => {
    const { log, q, other } = knobs()
    fireEvent.pointerDown(q, { clientX: 0, clientY: 0 })
    over = other
    fireEvent.pointerUp(q, { clientX: 100, clientY: 0 })
    expect(log).toEqual(['q'])
  })
})

describe('two repeating keys together', () => {
  it('two fingers: acts once and stops the repeat', () => {
    const { log, inc, dec } = keys()
    fireEvent.pointerDown(inc, { pointerId: 1 })
    fireEvent.pointerDown(dec, { pointerId: 2 })
    vi.advanceTimersByTime(2000)
    expect(log).toEqual(['inc', 'both'])
    fireEvent.pointerUp(inc, { pointerId: 1 })
    fireEvent.pointerUp(dec, { pointerId: 2 })
    fireEvent.pointerDown(dec, { pointerId: 1 })
    expect(log).toEqual(['inc', 'both', 'dec'])
    fireEvent.pointerUp(dec, { pointerId: 1 })
  })
  it('one mouse: held on one, slid onto the other', () => {
    const { log, inc, dec } = keys()
    fireEvent.pointerDown(inc, { pointerId: 1 })
    fireEvent.pointerLeave(inc)
    fireEvent.pointerEnter(dec, { pointerId: 1, buttons: 1 })
    expect(log).toEqual(['inc', 'both'])
  })
})

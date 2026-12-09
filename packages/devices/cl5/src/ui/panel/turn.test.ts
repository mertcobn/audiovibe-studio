import { describe, expect, it } from 'vitest'
import { DRAG_PX_PER_DETENT, takeDetents, wheelPixels, WHEEL_PX_PER_DETENT } from './turn'

describe('knob turning speed', () => {
  it('a drag turns one detent every 2 px (twice the old speed)', () => {
    expect(DRAG_PX_PER_DETENT).toBe(2)
    expect(takeDetents(20, DRAG_PX_PER_DETENT)).toEqual({ detents: 10, rest: 0 })
    expect(takeDetents(-5, DRAG_PX_PER_DETENT)).toEqual({ detents: -2, rest: -1 })
  })
  it('one mouse wheel notch (100 px) turns two detents; a trackpad adds up small steps', () => {
    expect(takeDetents(-wheelPixels(100, 0), WHEEL_PX_PER_DETENT).detents).toBe(-2)
    let acc = 0
    let total = 0
    for (let i = 0; i < 10; i++) {
      acc += -wheelPixels(-10, 0) // wheel up = clockwise, as in Encoder
      const t = takeDetents(acc, WHEEL_PX_PER_DETENT)
      total += t.detents
      acc = t.rest
    }
    expect(total).toBe(2)
  })
  it('line and page wheel modes count as pixels', () => {
    expect(wheelPixels(3, 1)).toBe(99)
    expect(wheelPixels(1, 2)).toBe(800)
  })
})

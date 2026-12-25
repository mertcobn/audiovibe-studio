// @vitest-environment jsdom
// The engine reports the meters thirty times a second: only the meters may be drawn again, not the console.
import { act, render } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { pm7Meters } from '../meters'
import { Front } from './Front'

const curves = vi.hoisted(() => ({ n: 0 }))
vi.mock('../model/eq', async (load) => {
  const m = await load<typeof import('../model/eq')>()
  return { ...m, eqCurve: (...a: Parameters<typeof m.eqCurve>) => { curves.n++; return m.eqCurve(...a) } }
})
beforeEach(() => pm7Meters.setState(pm7Meters.getInitialState(), true))
const tick = (db: number) => act(() => pm7Meters.setState({ strips: { 'ch 1': db }, dyn1: { 'ch 1': -12 }, dyn2: {}, cue: [-20, -20] }))

it('a meter report draws no channel strip or EQ curve again', () => {
  render(<Front label="PM7 1" />)
  tick(-30)
  curves.n = 0
  tick(-12)
  tick(-6)
  expect(curves.n).toBe(0)
})
it('the meters follow the level: strip LEDs, touch screens and SELECTED CHANNEL', () => {
  const { container } = render(<Front label="PM7 1" />)
  const parts = () => ['[data-strip="ch 1"]', '[data-bay-screen="l"]', '[data-bay-screen="c"]', '[data-selected="ch 1"]'].map((q) => container.querySelector(q)!.innerHTML)
  tick(-30)
  const low = parts()
  tick(-3)
  parts().forEach((html, i) => expect(html).not.toBe(low[i]))
  const loud = parts()
  tick(-30)
  expect(parts()).toEqual(low)
  expect(loud).not.toEqual(low)
})

import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Pm7RearView, Pm7View } from '../device'
import { PM7_JACKS } from '../layout'
import { createPm7State } from '../model/state'

afterEach(cleanup)
const front = (state = createPm7State()) => render(<Pm7View label="PM7" jacks={{}} state={state} onStateChange={() => {}} />).container
const ids = (c: HTMLElement, attr: string) => [...c.querySelectorAll(`[${attr}]`)].map((e) => e.getAttribute(attr)!)

it('draws every fader, and no key, knob or fader twice', () => {
  const c = front()
  expect(ids(c, 'data-fader')).toHaveLength(38)
  for (const a of ['data-key', 'data-knob', 'data-fader']) {
    const all = ids(c, a)
    expect(all.length).toBeGreaterThan(30)
    expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([])
  }
})

it('shows the state: a channel turned off loses its ON lamp and its name follows', () => {
  const lit = (c: HTMLElement) => c.querySelectorAll('.pm7-key.is-on').length
  const before = lit(front())
  cleanup()
  const s = createPm7State()
  s.channels[4].on = false
  s.channels[4].name = 'Bass'
  const c = front(s)
  expect(lit(c)).toBe(before - 1)
  expect(c.textContent).toContain('Bass')
})

it('has no photograph in it', () => {
  expect(front().querySelector('image, img')).toBeNull()
})

it('puts every rear jack in place, clickable, with its plug', () => {
  const onJack = vi.fn()
  const view = (jacks = {}) => <Pm7RearView label="PM7" jacks={jacks} onJack={onJack} selected="OUT2" />
  const { container, rerender } = render(view())
  expect(ids(container, 'data-jack').sort()).toEqual(PM7_JACKS.map((j) => j.id).sort())
  fireEvent.click(container.querySelector('[data-jack="IN3"]')!)
  expect(onJack).toHaveBeenCalledWith('IN3')
  expect(container.querySelector('[data-jack="OUT2"]')!.classList.contains('is-selected')).toBe(true)
  const bare = container.querySelector('[data-jack="IN1"]')!.childElementCount
  rerender(view({ IN1: { plugged: true } }))
  expect(container.querySelector('[data-jack="IN1"]')!.childElementCount).toBe(bare + 1)
})

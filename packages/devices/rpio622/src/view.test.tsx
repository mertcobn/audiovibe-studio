// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createRpio622State, Rpio622RearView, Rpio622View, type Rpio622State } from './device'

;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
let root: Root, box: HTMLDivElement
beforeEach(() => { box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
const $ = (q: string) => box.querySelector(q)
const lit = (id: string) => $(`[data-led="${id}"]`)?.getAttribute('data-on') === 'true'
const show = (state: Rpio622State, more: Partial<Parameters<typeof Rpio622View>[0]> = {}) =>
  act(() => root.render(<Rpio622View label="A" jacks={{}} state={state} {...more} />))

test('every connector is clickable and nothing on either side is a photo', () => {
  const onJack = vi.fn()
  show(createRpio622State(), { onJack })
  expect(box.querySelectorAll('[data-jack]')).toHaveLength(96)
  act(() => { $('[data-jack="IN17"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect(onJack.mock.calls[0][0]).toBe('IN17')
  expect($('image')).toBeNull()
  act(() => root.render(<Rpio622RearView label="A" jacks={{}} />))
  expect($('image')).toBeNull()
  expect($('[data-jack]')).toBeNull()
})

test('SIG over -40 dBFS, PEAK over -3 dBFS, all dark without power', () => {
  show(createRpio622State(), { levels: { IN1: -39, IN2: -41, IN3: -2, OUT1: -20 } })
  expect([lit('IN1-SIG'), lit('IN1-PEAK'), lit('IN2-SIG'), lit('IN3-PEAK'), lit('OUT1-SIG')]).toEqual([true, false, false, true, true])
  show({ ...createRpio622State(), power: false, powerA: false, powerB: false }, { levels: { IN1: -2 } })
  expect(box.querySelectorAll('[data-led][data-on="true"]')).toHaveLength(0)
  expect($('[data-status]')!.getAttribute('data-status')).toBe('off')
})

test('the rear lamps follow the power', () => {
  const s = createRpio622State()
  act(() => root.render(<Rpio622RearView label="A" jacks={{}} state={s} />))
  expect(box.querySelectorAll('[data-led^="REAR"][data-on="true"]').length).toBeGreaterThan(0)
  act(() => root.render(<Rpio622RearView label="A" jacks={{}} state={{ ...s, power: false }} />))
  expect(box.querySelectorAll('[data-on="true"]')).toHaveLength(0)
})

test('SRC lamps follow what the PM7 sets for a pair', () => {
  const state = createRpio622State()
  state.src[1] = state.src[8] = true
  show(state)
  expect(['AESIN12', 'AESIN34', 'AESOUT12', 'AESOUT34'].map((id) => lit(`${id}-SRC`))).toEqual([false, true, true, false])
})

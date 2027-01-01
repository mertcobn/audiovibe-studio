// @vitest-environment jsdom
// What the two screens show and open goes with the panel (OM p.99-105, 222-223, 354).
import { produce } from 'immer'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { METER_POINTS, pm7Meters } from '../meters'
import { createPm7State, type Pm7State } from '../model/state'
import { Front } from './Front'

afterEach(cleanup)
beforeEach(() => pm7Meters.setState(pm7Meters.getInitialState(), true))

function live(set: (s: Pm7State) => void = () => {}) {
  const box = { s: produce(createPm7State(), (d) => { set(d as Pm7State) }) }
  const view = () => <Front label="PM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const find = (sel: string) => r.container.querySelector(sel)
  let pointerId = 1
  const tap = (sel: string) => { const e = find(sel); if (!e) throw new Error(sel); pointerId++; fireEvent.pointerDown(e, { button: 0, buttons: 1, pointerId }); fireEvent.pointerUp(window, { pointerId }) }
  return { box, find, tap, text: (bay: string) => [...r.container.querySelectorAll(`[data-bay-screen="${bay}"] text`)].map((e) => e.textContent) }
}
const C = '[data-bay-screen="c"]'

describe('SELECTED CHANNEL VIEW', () => {
  it.each([
    ['over|c|lib|ch-in', 'lib'], ['over|c|name|ch 1', 'name'], ['over|c|port-in|cha 1', 'port'], ['over|c|port-in|chb 1', 'port'], ['over|c|ask|time|ch 1', 'time'],
  ])('%s opens its window, and × closes it', (btn, popup) => {
    const t = live()
    t.tap(`${C} [data-btn="${btn}"]`)
    expect(t.find(`${C} [data-popup="${popup}"]`)).not.toBeNull()
    t.tap(`${C} [data-popup] [data-btn="close"]`)
    expect(t.find('[data-popup]')).toBeNull()
  })
  it('RECALL SAFE opens the RECALL SAFE screen', () => {
    const t = live()
    t.tap(`${C} [data-btn="open|c|scene/safe"]`)
    expect(t.find(`${C} [data-popup="scene/safe"]`)).not.toBeNull()
  })
  it('the button names the cue buses of the channel', () => {
    expect(live((s) => { s.cue.dest[0] = 2 }).text('c')).toContain('B')
    expect(live((s) => { s.cue.dest[0] = 3 }).text('c')).toContain('A+B')
  })
  it('each meter shows its own place, GR its reduction', () => {
    const t = live()
    const height = (sel: string) => Number(t.find(`${C} ${sel}`)!.getAttribute('height'))
    act(() => pm7Meters.setState({ strips: { 'ch 1': -60 }, points: { 'ch 1': METER_POINTS.map((p) => (p === 'gain' ? -30 : -60)) }, dyn2: { 'ch 1': -15 } }))
    expect([height('[data-level="gain"] rect:nth-of-type(2)') > 5, height('[data-level="eq"] rect:nth-of-type(2)'), height('[data-gr="2"]')]).toEqual([true, 0, 10])
  })
})

it('OVERVIEW marks cued and isolated channels and names their buses', () => {
  const t = live((s) => { s.cue.on[2] = true; s.cue.dest[2] = 3; s.channels[3].isolate = true })
  expect([t.find('[data-cue="ch 3"]'), t.find('[data-iso="ch 4"]')]).not.toContain(null)
  expect([t.find('[data-cue="ch 4"]'), t.find('[data-iso="ch 3"]')]).toEqual([null, null])
  expect(t.text('l')).toContain('CUE A B')
})

it('SENDS ON FADER: ON and the knobs of the window answer a touch', () => {
  const t = live((s) => { s.ui.bays[1].sof = true; Object.assign(s.ui, { popup: 'sof', popupBay: 1 }) })
  t.tap('[data-popup="sof"] [data-turn="c|ch 13|fader"]')
  t.tap('[data-popup="sof"] [data-btn="flip|ch 13|on"]')
  expect([t.box.s.ui.touch, t.box.s.channels[12].on]).toEqual(['fader', !createPm7State().channels[12].on])
})

it('a LINK button of PREFERENCES parts a screen from the keys', () => {
  const t = live((s) => { Object.assign(s.ui, { popup: 'setup/pref1', popupBay: 1 }) })
  t.tap('[data-btn="sel-link|selScrL"]')
  t.tap('[data-key="sel-l-4"]')
  expect([t.box.s.ui.sels[0], t.box.s.selected]).toEqual(['ch 1', 'ch 4'])
})

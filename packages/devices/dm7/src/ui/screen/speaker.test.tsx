// @vitest-environment jsdom
// MONITOR (RM p.226-228): Speaker Select, Setup Speaker, and a dimmer switch for each monitor.
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { produce } from 'immer'
import { mixGains } from '../../model/gains'
import { createDm7State, parseDm7State, type Dm7State } from '../../model/state'
import { Dm7Front } from '../Front'

afterEach(cleanup)

function live() {
  const box = { s: produce(createDm7State(), (d) => { Object.assign(d.ui, { screen: 'monitor', tab: 0, menu: true }); d.patch.outputs[0] = 'monAL'; d.patch.outputs[1] = 'monAR'; d.patch.outputs[5] = 'mix3' }) as Dm7State }
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const btn = (id: string) => fireEvent.click(r.container.querySelector(`[data-screen-btn="${id}"]`)!)
  const isOn = (id: string) => !!r.container.querySelector(`[data-screen-btn="${id}"] .dm7-s-btnon`)
  return { box, btn, isOn }
}

it('MONITOR A plays on the chosen speaker only; ALT1 takes its ports in Setup Speaker', () => {
  const { box, btn, isOn } = live()
  const out = () => [0, 1, 4, 5].map((p) => mixGains(box.s).outputs[p])
  btn('mon-side-1'); btn('mon-speaker-setup')
  btn('speaker-alt1-l'); btn('port-sel-5'); btn('port-close')
  btn('speaker-alt1-r'); btn('port-sel-6'); btn('port-close'); btn('speaker-close')
  expect(box.s.monitor.spk[0]).toEqual([4, 5, -1])
  expect(out()).toEqual(['monAL', 'monAR', 'off', 'off'])
  btn('mon-speaker-alt1')
  expect([isOn('mon-speaker-alt1'), isOn('mon-speaker-main')]).toEqual([true, false])
  expect(out()).toEqual(['off', 'off', 'monAL', 'monAR'])
  btn('mon-speaker-main')
  expect(out()).toEqual(['monAL', 'monAR', 'off', 'off'])
})

it('DIM A and DIM B are two switches, on both MONITOR pages', () => {
  const { box, btn, isOn } = live()
  btn('mon-ov-dim-b')
  expect([box.s.monitor.dim, box.s.monitor.dimB]).toEqual([false, true])
  btn('mon-side-1')
  expect([isOn('mon-dim'), isOn('mon-dim-b')]).toEqual([false, true])
  btn('mon-dim')
  expect(box.s.monitor.dim).toBe(true)
})

it('an older project dims both with its one switch, and a broken speaker is MAIN', () => {
  const old = JSON.parse(JSON.stringify(createDm7State()))
  old.monitor.dim = true; delete old.monitor.dimB; old.monitor.speaker = 'X'
  const m = parseDm7State(old).monitor
  expect([m.dimB, m.speaker]).toEqual([true, 'MAIN'])
})

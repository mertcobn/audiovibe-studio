// @vitest-environment jsdom
// DCA Roll-out (RM p.101 Roll-out to; RIVAGE PM OM p.234 for its use): a DCA's [SEL] puts its member channels on the next bay.
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from '../model/state'
import { Dm7Front, faderY } from './Front'

afterEach(cleanup)
function mount(members: number[], f: (s: Dm7State) => void = () => {}) {
  const box: { s: Dm7State } = { s: createDm7State() }
  for (const m of members) box.s.channels[m].dca[1] = true
  box.s.ui.bank = 2
  f(box.s)
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const q = (sel: string) => r.container.querySelector(sel)!
  const key = (id: string) => fireEvent.click(q(`[data-key="${id}"]`))
  const fade = (id: string, db: number) => {
    fireEvent.pointerDown(q(`[data-fader-cap="${id}"]`), { clientY: faderY(-138), pointerId: 1, button: 0 })
    fireEvent.pointerMove(q(`[data-fader-cap="${id}"]`), { clientY: faderY(db), pointerId: 1 })
    fireEvent.pointerUp(q(`[data-fader-cap="${id}"]`), { pointerId: 1 })
  }
  const on = (id: string) => q(`[data-key="${id}"]`).getAttribute('class')!.includes('is-on')
  return { box, key, fade, on, q }
}

describe('DCA Roll-out', () => {
  it('[SEL] of a DCA puts its members on the other bay; the rest of the faders do nothing', () => {
    const { box, key, fade, on } = mount([4, 30, 70])
    key('sel-l-2')
    fade('c-2', 0)
    fade('c-4', 0)
    expect(box.s.channels[30].fader).toBeCloseTo(0, 0)
    expect(box.s.channels.filter((c) => c.fader > -138)).toHaveLength(1)
    key('on-c-3')
    expect(box.s.channels[70].mute).toBe(true)
    expect([on('on-c-1'), on('on-c-4')]).toEqual([true, false])
    key('sel-c-1')
    expect(box.s.ui.selected).toBe(4)
  })
  it('the same [SEL] again, or any bank or layer key, brings the bay back', () => {
    for (const out of ['sel-l-2', 'bank-r-in', 'bank-r-out', 'bank-l-in', 'udk-l-2']) {
      const { box, key } = mount([4])
      key('sel-l-2')
      expect(box.s.ui.roll.dca).toBe(1)
      key(out)
      expect(box.s.ui.roll.dca, out).toBe(-1)
      cleanup()
    }
  })
  it('another DCA takes the roll-out over; only one at a time', () => {
    const { box, key, fade } = mount([4], (s) => { s.channels[9].dca[2] = true })
    key('sel-l-2')
    key('sel-l-3')
    fade('c-1', 0)
    expect(box.s.channels[9].fader).toBeCloseTo(0, 0)
  })
  it('more than 12 members: the DCA strip\'s encoder scrolls them', () => {
    const { box, key, q } = mount(Array.from({ length: 15 }, (_, k) => k + 20))
    key('sel-l-2')
    key('sel-c-1')
    expect(box.s.ui.selected).toBe(20)
    for (let k = 0; k < 9; k++) fireEvent.wheel(q('[data-knob="l-2"]'), { deltaY: -100 })
    key('sel-c-12')
    expect(box.s.ui.selected).toBe(34)
  })
  it('the bay\'s OVERVIEW shows the members', () => {
    const { key, q } = mount([30], (s) => { s.channels[30].name = 'GTR'; s.ui.viewC = 'overview' })
    key('sel-l-2')
    const names = [...q('[data-key="sel-l-2"]').ownerDocument.querySelectorAll('text')].map((t) => t.textContent)
    expect(names).toContain('GTR')
  })
  it('from bay C it goes to bay L; PREFERENCE › Roll-out to This Bay keeps it on the DCA\'s own bay', () => {
    const a = mount([4], (s) => { s.ui.bank = 0; s.ui.bankC = 2; s.channels[4].dca[13] = true })
    a.key('sel-c-2')
    a.fade('l-1', 0)
    expect(a.box.s.channels[4].fader).toBeCloseTo(0, 0)
    cleanup()
    const b = mount([4], (s) => { s.pref.rollTo = 'This Bay' })
    b.key('sel-l-2')
    b.fade('l-1', 0)
    expect(b.box.s.channels[4].fader).toBeCloseTo(0, 0)
  })
  it('a project opens without a roll-out', () => {
    const s = createDm7State()
    s.ui.roll = { dca: 3, bay: 1, first: 0 }
    expect(parseDm7State(JSON.parse(JSON.stringify(s))).ui.roll.dca).toBe(-1)
  })
})

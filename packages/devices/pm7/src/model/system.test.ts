import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { clockText, gpoActive } from './system'
import { param } from './params'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const setup = (page: string) => run(createPm7State(), 'open|c|setup', `page|setup/${page}`)

describe('system windows', () => {
  it('locks at once without a password and opens with a touch', () => {
    let s = run(setup('main'), 'lock|', 'pass-ok|')
    expect(s.ui.locked).toBe(true)
    s = produce(s, (d) => pressKey(d, 'on-c1'))
    expect(s.channels[0].on).toBe(createPm7State().channels[0].on)
    expect(run(s, 'unlock|').ui.locked).toBe(false)
  })
  it('locks with a password typed twice and opens with it only', () => {
    const typed = run(setup('main'), 'lock|', 'pass|1', 'pass|2', 'pass-field|b', 'pass|1', 'pass|3', 'pass-ok|')
    expect(typed.ui.locked).toBe(false)
    let s = run(typed, 'pass|CLEAR', 'pass|1', 'pass|2', 'pass-ok|')
    expect(s.ui.locked).toBe(true)
    s = run(s, 'unlock|', 'pass|9', 'pass-ok|')
    expect(s.ui.locked).toBe(true)
    s = run(s, 'pass|CLEAR', 'pass|1', 'pass|2', 'pass-ok|')
    expect([s.ui.locked, s.ui.sub, s.ui.popup]).toEqual([false, '', 'setup/main'])
  })
  it('initializes what is chosen', () => {
    let s = produce(setup('init'), (d) => { d.channels[0].fader = 0; d.scenes.push({ num: 100, title: 'A', comment: '', protect: false, data: '{}' }) })
    s = run(s, 'put|ui', 'init|3', 'init-go|')
    expect(s.ui.over).toMatch(/^INITIALIZE/)
    s = run(s, 'over-ok|')
    expect([s.scenes.length, s.channels[0].fader]).toEqual([0, 0])
    s = run(s, 'init|3', 'init-go|', 'over-ok|')
    expect(s.channels[0].fader).toBe(createPm7State().channels[0].fader)
  })
  it('sets the clock with OK, not with CANCEL', () => {
    const now = Date.UTC(2017, 2, 3, 16, 25, 58)
    const turn = (s: Pm7State) => produce(s, (d) => { const p = param(d, '', 'date-0')!; p.set(p.step(1, false)); d.ui.setup.date.order = 0 })
    const s = turn(setup('date'))
    expect(clockText(s.ui.setup.date, now)).toEqual(['03 / 03 / 2018', '04 : 25 : 58 pm'])
    expect(run(s, 'close').setup.date).toEqual(createPm7State().setup.date)
    expect(run(s, 'date-ok|').setup.date.order).toBe(0)
  })
  it('GPI OUT follows CUE, and TEST', () => {
    let s = createPm7State()
    expect(gpoActive(s, 0)).toBe(false)
    s = produce(s, (d) => { d.cue.on[0] = true })
    expect([0, 1, 2, 4, 6].map((i) => gpoActive(s, i))).toEqual([true, false, false, true, false])
    expect(gpoActive(run(s, 'open|c|setup', 'gpo-test|1'), 1)).toBe(true)
  })
  it('gives a GPI port its function and keeps it with the project', () => {
    const s = run(setup('gpi'), 'udk|gpi|0|6', 'udk-ok|', 'udk|gpo|0|0', 'udk-pick|0|0', 'udk-ok|', 'tog|setup.gpi.latch.0')
    const back = parsePm7State(JSON.parse(JSON.stringify(s)))
    expect([back.setup.gpi.out[0], back.setup.gpi.latch[0]]).toEqual(['', !createPm7State().setup.gpi.latch[0]])
  })
})

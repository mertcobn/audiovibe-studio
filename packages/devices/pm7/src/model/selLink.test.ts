// SEL LINK (OM p.79-80, 354): what a screen has selected, the [SEL] keys of each bay and the Selected Channel section.
import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey, pressTurn, turnKnob } from './panel'
import { keySel, screenSel } from './selLink'
import { createPm7State, parsePm7State, type Pm7State } from './state'

type D = Draft<Pm7State>
const run = (s: Pm7State, ...steps: ((d: D) => void)[]) => steps.reduce((x, f) => produce(x, (d) => { f(d) }), s)
const key = (k: string) => (d: D) => pressKey(d, k)
const on = (bay: number, btn: string) => (d: D) => pressButton(d, btn, false, bay)
const all = (s: Pm7State) => [screenSel(s, 0), screenSel(s, 1), keySel(s, 0), keySel(s, 1), keySel(s, 2), s.selected]

describe('SEL LINK', () => {
  it('everything goes together from the factory', () => {
    expect(all(run(createPm7State(), key('sel-l-4')))).toEqual(Array(6).fill('ch 4'))
    expect(all(run(createPm7State(), on(0, 'sel|ch 7')))).toEqual(Array(6).fill('ch 7'))
  })
  it('a screen on its own keeps its channel, and choosing on it leaves the keys alone', () => {
    let s = run(createPm7State(), key('sel-l-4'), on(1, 'sel-link|selScrL'), key('sel-l-6'))
    expect(all(s)).toEqual(['ch 4', 'ch 6', 'ch 6', 'ch 6', 'ch 6', 'ch 6'])
    s = run(s, on(0, 'step|1'))
    expect(all(s)).toEqual(['ch 5', 'ch 6', 'ch 6', 'ch 6', 'ch 6', 'ch 6'])
    // linked again, the screen follows the keys
    expect(all(run(s, on(1, 'sel-link|selScrL')))).toEqual(Array(6).fill('ch 6'))
  })
  it('the keys of bay L parted from bay C take their screen with them', () => {
    const s = run(createPm7State(), on(1, 'sel-link|selLC'), key('sel-l-3'), key('sel-c-2'))
    expect(all(s)).toEqual(['ch 3', 'ch 14', 'ch 3', 'ch 14', 'ch 14', 'ch 14'])
  })
  it('bays L and C together, parted from the Selected Channel section', () => {
    const s = run(createPm7State(), on(1, 'sel-link|selCR'), key('sel-l-3'), key('sel-r-1'))
    expect(all(s)).toEqual(['ch 3', 'ch 3', 'ch 3', 'ch 3', 'ch 25', 'ch 25'])
  })
  it('the knobs of a screen on its own turn the channel it shows', () => {
    let s = run(createPm7State(), key('sel-l-4'), on(1, 'sel-link|selScrC'), key('sel-l-6'), (d) => pressTurn(d, 'c|ch 4|pan'))
    s = run(s, (d) => turnKnob(d, 'screen-c-2', 3), (d) => turnKnob(d, 'touch-c', 2))
    expect([s.channels[3].pan, s.channels[5].pan, s.selected]).toEqual([5, 0, 'ch 6'])
  })
  it('a damaged project falls back to a channel that exists', () => {
    const raw = JSON.parse(JSON.stringify(createPm7State()))
    raw.prefs.selScrL = false
    raw.ui.sels = ['nothing', 5]
    expect(screenSel(parsePm7State(raw), 0)).toBe('ch 1')
  })
})

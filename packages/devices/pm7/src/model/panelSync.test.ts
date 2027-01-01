// The windows over the screens and the panel show and turn the same thing: SENDS ON FADER (OM p.222-223), [TOUCH AND TURN] (p.71, 83).
import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey, pressTurn, turnKnob } from './panel'
import { recallText } from './filters'
import { createPm7State, parsePm7State, type Pm7State } from './state'

type D = Draft<Pm7State>
const run = (s: Pm7State, ...steps: ((d: D) => void)[]) => steps.reduce((x, f) => produce(x, (d) => { f(d) }), s)
const from = (set: (d: D) => void) => produce(createPm7State(), (d) => { set(d) })
const key = (k: string) => (d: D) => pressKey(d, k)
const btn = (...b: string[]) => (d: D) => b.forEach((x) => pressButton(d, x))

describe('SENDS ON FADER', () => {
  it('the screen encoders and [TOUCH AND TURN] turn the knobs of the window', () => {
    let s = run(createPm7State(), key('sof-c'), (d) => turnKnob(d, 'screen-c-3', 4))
    expect(s.channels[14].fader).not.toBe(createPm7State().channels[14].fader)
    s = run(s, (d) => pressTurn(d, 'c|ch 14|fader'), (d) => turnKnob(d, 'touch-c', 4))
    expect(s.channels[13].fader).not.toBe(createPm7State().channels[13].fader)
  })
  it('the knobs are what PREFERENCES shows there', () => {
    let s = run(from((d) => { d.prefs.sofShows = 'SEND LEVEL' }), key('sof-c'), (d) => turnKnob(d, 'screen-c-1', 4))
    expect([s.channels[12].sends.level[0] > -138, s.channels[12].fader]).toEqual([true, createPm7State().channels[12].fader])
    s = run(from((d) => { d.prefs.sofShows = 'SEND PAN'; d.buses.stereo[0] = true }), key('sof-c'), (d) => turnKnob(d, 'screen-c-1', 4))
    expect(s.channels[12].sends.pan[0]).toBe(4)
  })
  it('leaving the mode on one bay leaves the window of the other', () => {
    let s = run(createPm7State(), key('sof-l'), key('sof-c'), key('sof-l'))
    expect([s.ui.popup, s.ui.popupBay, s.ui.bays[1].sof]).toEqual(['sof', 1, true])
    s = run(s, key('sof-c'))
    expect(s.ui.popup).toBe('')
  })
  it('SEND TO and the send chosen on a screen go together', () => {
    let s = run(createPm7State(), (d) => pressTurn(d, 'l|ch 1|send-4'))
    expect(s.ui.sendTo).toBe('mix 5')
    s = run(s, btn('sof-mix-9'))
    expect(s.ui.touch).toBe('send-8')
    // a stereo bus is one send with two knobs
    s = run(from((d) => { d.buses.stereo[2] = true }), btn('sof-mix-5'), (d) => pressTurn(d, 'l|ch 1|send-5'))
    expect(s.ui.sendTo).toBe('mix 5')
  })
})

describe('[TOUCH AND TURN] in the windows behind the menu bar', () => {
  const cases: [string, string, (s: Pm7State) => unknown][] = [
    ['monitor/main', '@monitor.dimLevel', (s) => s.monitor.dimLevel],
    ['monitor/osc', '@osc.level.0', (s) => s.osc],
    ['setup/main', 'bright-panel', (s) => s.bright.panel],
  ]
  it.each(cases)('%s %s', (popup, name, read) => {
    const s = run(from((d) => { Object.assign(d.ui, { popup, popupBay: 1 }) }), (d) => pressTurn(d, `c||${name}`))
    expect(read(run(s, (d) => turnKnob(d, 'touch-c', -3)))).not.toEqual(read(s))
  })
  it('a knob whose window is closed is not turned any more', () => {
    const s = run(from((d) => { Object.assign(d.ui, { popup: 'setup/main', popupBay: 1 }) }), (d) => pressTurn(d, 'c||bright-panel'), btn('close'), (d) => turnKnob(d, 'touch-c', -3))
    expect(s.bright.panel).toBe(createPm7State().bright.panel)
  })
})

describe('SELECTED CHANNEL VIEW', () => {
  it('RECALL SAFE says how much of the channel is safe (OM p.99)', () => {
    expect(recallText(createPm7State(), 'ch 1')).toBe('ALL')
    expect(recallText(run(createPm7State(), btn('open|c|scene/safe'), (d) => { d.safe.rows = 'f' }), 'ch 1')).toBe('PARTIAL')
    expect(recallText(from((d) => { d.safe.rows = 'f'.repeat(60) }), 'ch 1')).toBe('OFF')
    expect(recallText(from((d) => { d.safe.rows = 'f'.repeat(60) }), 'ch 2')).toBe('ALL')
  })
  it('INPUT A and B are patched each on its own, whichever plays', () => {
    const s = run(createPm7State(), btn('port-in|chb 3', 'port-group|0', 'port-pick|4'))
    expect([s.patch.inputs[2], s.patch.inputsB[2], s.patch.useB[2]]).toEqual([createPm7State().patch.inputs[2], 'OMNI 5', false])
  })
  it('the CH library stores and recalls a channel with its head amp, without name and safes', () => {
    let s = from((d) => { Object.assign(d.channels[0], { gain: 30, fader: -7, name: 'Vox', isolate: true }); d.channels[0].eq.bands[1].gain = 5 })
    s = run(s, btn('lib|ch-in', 'lib-store|', 'over-ok|', 'close', 'sel|ch 2', 'lib|ch-in', 'lib-recall|'))
    const [a, b] = s.channels
    expect([b.gain, b.fader, b.eq.bands[1].gain, b.isolate, b.name]).toEqual([30, a.fader, 5, false, createPm7State().channels[1].name])
    expect(s.libs['ch-in']).toMatchObject([{ no: 1, title: 'Vox', type: 'INPUT' }])
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).libs['ch-in']).toHaveLength(1)
  })
  it('an output preset of another type conflicts but is recalled, the rest as from the factory (OM p.94)', () => {
    let s = from((d) => { d.selected = 'mix 1'; d.mixes[0].fader = -9 })
    s = run(s, btn('lib|ch-out', 'lib-store|', 'over-ok|', 'close', 'sel|mtx 1', 'lib|ch-out', 'lib-recall|'))
    expect(s.matrices[0].fader).toBe(-9)
  })
})

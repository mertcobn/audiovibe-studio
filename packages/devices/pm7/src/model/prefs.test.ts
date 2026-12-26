import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey, pushKnob } from './panel'
import { createPm7State, type Pm7State } from './state'

const run = (from: Pm7State, ...ids: string[]) => ids.reduce((s, id) => produce(s, (d) => pressButton(d, id)), from)
const none = () => false

describe('confirmations of a patch (OM p.356)', () => {
  const grid = (prefs: Partial<Pm7State['prefs']>) => run(produce(createPm7State(), (d) => { Object.assign(d.prefs, prefs) }), 'open|c|patch/in')
  it('CHANGE asks before every change', () => {
    let s = run(grid({ patchChange: true }), 'cell|in|0|3')
    expect([s.patch.inputs[0], s.ui.over !== '']).toEqual(['', true])
    s = run(s, 'close')
    expect([s.patch.inputs[0], s.ui.over]).toEqual(['', ''])
    expect(run(s, 'cell|in|0|3', 'over-ok|').patch.inputs[0]).toBe('OMNI 4')
  })
  it('STEAL asks only when the channel or the port is patched already', () => {
    let s = run(grid({ patchSteal: true }), 'cell|in|0|3')
    expect(s.patch.inputs[0]).toBe('OMNI 4')
    s = run(s, 'cell|in|0|4')
    expect(s.patch.inputs[0]).toBe('OMNI 4')
    s = run(s, 'over-ok|')
    expect(s.patch.inputs[0]).toBe('OMNI 5')
    expect(run(s, 'cell|in|1|4').patch.inputs[1]).toBe('')
    expect(run(s, 'cell|in|0|4').patch.inputs[0]).toBe('')
  })
  it('the port windows ask too', () => {
    const s = run(grid({ patchChange: true }), 'port-in|ch 1', 'port-group|0', 'port-pick|2')
    expect(s.patch.inputs[0]).toBe('')
    const t = run(s, 'over-ok|')
    expect([t.patch.inputs[0], t.ui.sub]).toEqual(['OMNI 3', 'port|in|ch 1'])
  })
})

describe('SET DEFAULT VALUE and SET NOMINAL VALUE (OM p.359): held with a knob or a [SEL] key', () => {
  const set = (fn: string) => produce(createPm7State(), (d: Draft<Pm7State>) => { d.udk.keys[0][0] = fn; d.channels[0].pan = 20; d.channels[0].dyn[1].threshold = -7; d.channels[0].fader = -30 })
  const held = (k: string) => k === 'udk-1'
  it('a knob goes back', () => {
    for (const fn of ['SET DEFAULT VALUE', 'SET NOMINAL VALUE']) {
      const s = produce(set(fn), (d) => { pushKnob(d, 'sc-pan', none, held); pushKnob(d, 'dyn2-1', none, held) })
      expect([s.channels[0].pan, s.channels[0].dyn[1].threshold]).toEqual([0, -20])
    }
    expect(produce(set('SET DEFAULT VALUE'), (d) => pushKnob(d, 'sc-pan', none, none)).channels[0].pan).toBe(20)
  })
  it('[SEL] sets the fader to 0 dB', () => {
    const s = produce(set('SET NOMINAL VALUE'), (d) => pressKey(d, 'sel-l-1', { with: held }))
    expect(s.channels[0].fader).toBe(0)
  })
})

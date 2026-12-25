import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton, pressKey, turnTouch } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { activeKnob } from './screen'
import { valueText } from '../ui/format'

const start = (fn: (d: Draft<Pm7State>) => void = () => {}) => produce(createPm7State(), fn)
const run = (s: Pm7State, ...list: string[]) => list.reduce((x, id) => produce(x, (d) => { pressButton(d, id) }), s)
const turn = (s: Pm7State, name: string, n: number) => produce(s, (d) => { turnTouch(d, `c||${name}`, n) })

describe('the MONITOR screens (OM p.162-188)', () => {
  it('opens from the menu bar, a window closes back to it', () => {
    let s = run(createPm7State(), 'open|c|monitor')
    expect(s.ui.popup).toBe('monitor/main')
    s = run(s, 'page|monitor/settings', 'close')
    expect(s.ui.popup).toBe('monitor/main')
    expect(run(s, 'open|c|monitor').ui.popup).toBe('')
  })
  it('switches, choices, lists and knobs by the name of what they set', () => {
    let s = run(createPm7State(), 'tog|monitor.dimmer', 'put|monitor.source.1|4', 'pick|opt|cue.inPoint.0|AFL', 'tog|cue.mix.1')
    expect(s.monitor).toMatchObject({ dimmer: true, source: [0, 4] })
    expect(s.cue).toMatchObject({ inPoint: ['AFL', 'PFL PRE FADER'], mix: [false, true] })
    s = turn(turn(s, '@monitor.dimLevel', 100), '@osc.freq.0', -1)
    expect(s.monitor.dimLevel).toBe(0)
    expect(s.osc.freq[0]).toBeLessThan(1000)
    expect(valueText(start(), '', '@monitor.dimLevel')).toBe('-20.00')
  })
  it('a path outside the menus sets nothing', () => {
    const s = createPm7State()
    expect(run(s, 'tog|version', 'put|scenes|[]', 'tog|monitor.nothing', 'put|__proto__.x|1')).toBe(s)
  })
  it('the screen encoders have the knobs above them', () => {
    const s = start((d) => { d.ui.popup = 'monitor/main'; d.ui.popupBay = 1 })
    expect(activeKnob(s, 1, 1)[1]).toBe('@monitor.dimLevel')
  })
  it('DEFINE takes up to eight sources, touched again one goes; CLEAR ALL, SET BY SEL (OM p.165)', () => {
    let s = run(createPm7State(), 'open|c|monitor', 'page|monitor/source', 'choose-in|define|0|in', 'chosen-clear|', ...Array.from({ length: 10 }, (_, i) => `chosen|ch ${i + 1}`))
    expect(s.monitor.defines[0].filter(Boolean)).toHaveLength(8)
    s = run(s, 'chosen|ch 2', 'chosen|tb')
    expect(s.monitor.defines[0]).toEqual(['ch 1', 'ch 3', 'ch 4', 'ch 5', 'ch 6', 'ch 7', 'ch 8', 'tb'])
    s = run(s, 'chosen-clear|', 'by-sel|')
    s = produce(s, (d) => { pressKey(d, 'sel-l-2') })
    expect(s.monitor.defines[0][0]).toBe('ch 2')
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).monitor.defines).toEqual(s.monitor.defines)
  })
  it('SOLO asks first and SOLO SAFE keeps channels out (OM p.175-176)', () => {
    let s = run(createPm7State(), 'solo|')
    expect(s.cue.solo).toBe(false)
    s = run(s, 'over-ok|', 'choose-in|safe|0|in', 'chosen|ch 4', 'chosen|st a l')
    expect(s.cue.solo).toBe(true)
    expect([s.channels[3].soloSafe, s.stereos[0].soloSafe]).toEqual([true, true])
    expect(run(s, 'solo|').cue.solo).toBe(false)
  })
  it('CUE SETTINGS: where each channel is cued, for one or for all (OM p.174)', () => {
    let s = run(createPm7State(), 'cue-dest|0|1')
    expect(s.cue.dest[0]).toBe(3)
    // a channel is never left without a bus
    s = run(s, 'cue-dest|0|0', 'cue-dest|0|1')
    expect(s.cue.dest[0]).toBe(2)
    s = run(s, 'cue-all|in|1')
    expect(s.cue.dest.slice(0, 120).every((v) => v & 2)).toBe(true)
    expect(s.cue.dest[120]).toBe(1)
  })
  it('INPUT PATCH of DIRECT IN steps on, OUTPUT PATCH takes several ports and changes its side (OM p.167, p.174)', () => {
    let s = run(createPm7State(), 'port-in|din 1', 'port-group|1', 'port-pick|3')
    expect(s.monitor.directIn[0].port).toBe('AES 4')
    s = run(s, 'port-step|1', 'port-pick|0', 'port-none|')
    expect(s.monitor.directIn.map((x) => x.port).slice(0, 2)).toEqual(['AES 4', ''])
    s = run(s, 'port-out|cue a l', 'port-group|0', 'port-pick|0', 'port-pick|1', 'port-out|cue a r', 'port-pick|1')
    expect(s.patch.outputs.slice(0, 2)).toEqual(['cue a l', 'cue a r'])
    expect(run(s, 'port-pick|1').patch.outputs[1]).toBe('')
  })
  it('oscillator and talk group destinations', () => {
    let s = run(createPm7State(), 'open|c|monitor', 'page|monitor/osc', 'osc-to|ch 3', 'osc-to|mon a l', 'choose-in|talk|2|out', 'chosen|mix 4')
    expect(s.osc.to).toEqual({ 'ch 3': true, 'mon a l': true })
    expect(s.talk.groups[2]).toEqual({ 'mix 4': true })
    s = parsePm7State(JSON.parse(JSON.stringify(s)))
    expect(s.osc.to['ch 3']).toBe(true)
    expect(run(s, 'osc-clear|').osc.to).toEqual({})
  })
  it('LAST CUE keeps one key a bus, MIX CUE all (OM p.171)', () => {
    let s = start((d) => { d.cue.mix[1] = true; d.cue.dest[2] = d.cue.dest[3] = 2 })
    s = produce(s, (d) => { for (const k of ['l-1', 'l-2', 'l-3', 'l-4']) pressKey(d, `cue-${k}`) })
    expect(s.cue.on.slice(0, 4)).toEqual([false, true, true, true])
  })
})

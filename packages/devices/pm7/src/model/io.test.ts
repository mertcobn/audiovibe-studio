// The I/O rack and CS1 windows (OM p.113-125): what a port keeps, whose head amp it is, WITH RECALL.
import { describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import { cardOf, haOf, ioParam, pressIo, rackOwn } from './io'
import { pressMenu } from './menus'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { recallScene, sceneEdited, storeScene } from './scenes'

const rack = (fn: (d: Draft<Pm7State>) => void = () => {}) => produce(createPm7State(), (d) => { d.racks = [{ unit: 1, psuA: true, psuB: true, v48: true }]; fn(d) })
const press = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) expect(pressMenu(d, b), b).toBe(true) })

describe('cards', () => {
  it('names the ports of every card of an RPio622 and of CS1', () => {
    expect(cardOf('M1:RY1')).toMatchObject({ box: 'M1 RY SLOT1', name: 'RY16-ML-SILK', kind: 'ha' })
    expect(cardOf('M2:RY2')!.ins.slice(0, 2)).toEqual(['RPIO 97', 'RPIO 98'])
    expect(cardOf('M1:RY5')!.outs).toEqual(Array.from({ length: 16 }, (_, i) => 156 + i))
    const ae = cardOf('M1:RY6')!
    expect(ae.ins[0]).toBe('RPIO 65')
    expect(ae.outs.slice(0, 4)).toEqual([172, 172, 173, 173])
    expect(cardOf('CS1:AES')!.outs).toEqual([8, 8, 9, 9, 10, 10, 11, 11])
    expect(cardOf('CS1:OMNI')!.ins).toHaveLength(8)
    expect(cardOf('M1:RY9')).toBeNull()
  })
})

describe('the head amp of a port', () => {
  it('is that of the channels it plays into', () => {
    let s = rack((d) => { d.patch.inputs[0] = d.patch.inputs[4] = 'RPIO 3' })
    s = press(s, 'io|phantom|RPIO 3', 'io|silk|RPIO 3')
    s = produce(s, (d) => ioParam(d, 'io:gain:RPIO 3')!.set(30))
    for (const i of [0, 4]) expect(s.channels[i]).toMatchObject({ gain: 30, phantom: true, silk: { on: true } })
    expect(s.channels[1].gain).not.toBe(30)
    s = press(s, 'io|gc|RPIO 3')
    expect(s.channels[4]).toMatchObject({ gc: true, gcGain: 30 })
  })
  it('without a channel stays with the port, and goes to the channel that is patched to it', () => {
    let s = produce(rack(), (d) => { ioParam(d, 'io:gain:RPIO 3')!.set(24); pressIo(d, 'phantom', 'RPIO 3') })
    expect(haOf(s, 'RPIO 3')).toMatchObject({ gain: 24, phantom: true })
    s = produce(s, (d) => { d.ui.sub = 'port|in|ch 2'; d.ui.port = 8 })
    s = press(s, 'port-pick|2')
    expect(s.patch.inputs[1]).toBe('RPIO 3')
    expect(s.channels[1]).toMatchObject({ gain: 24, phantom: true })
  })
})

describe('settings of the ports', () => {
  it('pairs share M/S and S-GAIN; an output keeps delay, phase and gain', () => {
    let s = press(rack(), 'io|ms|RPIO 2', 'io|phase|RPIO 2', 'io|hpf|RPIO 2', 'io|odelay|156', 'io|ophase|156')
    s = produce(s, (d) => { ioParam(d, 'io:sgain:RPIO 2')!.set(-6); ioParam(d, 'io:freq:RPIO 2')!.set(5000); ioParam(d, 'io:odelay:156')!.set(12); ioParam(d, 'io:ogain:156')!.set(99) })
    expect(s.io.in['RPIO 1']).toMatchObject({ ms: true, sGain: -6 })
    expect(s.io.in['RPIO 2']).toMatchObject({ invert: true, hpf: { on: true, freq: 2000 }, ms: false })
    expect(s.io.out['156']).toMatchObject({ invert: true, delay: { on: true, ms: 12 }, trim: 24 })
  })
  it('survive a save; broken ones do not', () => {
    const s = press(rack(), 'io|ms|RPIO 1', 'io|recall|M1:RY1', 'io|osrc|172', 'io|rate|172|88.2 kHz')
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).io).toEqual(s.io)
    expect(parsePm7State({ ...s, io: { in: { x: { ms: true }, 'OMNI 1': { sGain: 999, hpf: 3 } }, out: { 9999: {}, 0: { trim: 'a' } }, ha: 4, recall: { 'M1:RY1': 'no' } } }).io).toMatchObject({ in: { 'OMNI 1': { sGain: 24, hpf: { on: false, freq: 80 } } }, out: { 0: { trim: 0 } }, ha: {}, recall: {} })
  })
})

describe('scenes', () => {
  it('carry the ports; WITH RECALL off keeps the head amps and the patch of the card', () => {
    let s = rack((d) => { d.patch.inputs[0] = 'RPIO 1'; d.patch.inputs[1] = 'RPIO 17'; d.patch.twin[0] = 'mix 1'; d.patch.twin[16] = 'mix 1'; storeScene(d, 100, 'A') })
    expect(sceneEdited(s)).toBe(false)
    s = press(s, 'io|phase|RPIO 1', 'io|phase|RPIO 17', 'io|recall|M1:RY1', 'io|recall|M1:RY5')
    expect(sceneEdited(s)).toBe(true)
    s = produce(s, (d) => { d.channels[0].gain = d.channels[1].gain = 40; d.patch.twin[0] = d.patch.twin[16] = 'mix 9'; recallScene(d, 100) })
    expect(s.channels[0].gain).toBe(40)
    expect(s.channels[1].gain).not.toBe(40)
    expect(s.io.in['RPIO 1']?.invert).toBe(true)
    expect(s.io.in['RPIO 17']?.invert ?? false).toBe(false)
    expect([s.patch.twin[0], s.patch.twin[16]]).toEqual(['mix 9', 'mix 1'])
    expect(s.io.recall).toEqual({ 'M1:RY1': false, 'M1:RY5': false })
  })
})

it('an RPio622 hears of the head amps no channel takes and of SRC', () => {
  const s = press(rack((d) => { d.patch.inputs[0] = 'RPIO 1'; d.channels[0].gain = 50 }), 'io|phantom|RPIO 2', 'io|src|RPIO 68', 'io|osrc|172')
  const own = rackOwn(s, 1)
  expect(own.ha.some((h) => h.input === 0)).toBe(false)
  expect(own.ha.find((h) => h.input === 1)).toEqual({ input: 1, gain: -6, phantom: true })
  expect(own.src.flatMap((v, i) => (v ? [i] : []))).toEqual([1, 8])
})

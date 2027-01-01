import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { channelPort, rioOutJacks } from './patch'
import { autoPatch, clearPatches, controllable, danteSource, deviceStatus, keepHa, learnRio, mountDevice, mountOnline, offlineDevice, onlineDevice, patchIn, patchOut, refresh, rioOwn, selectable, sourceText, unmountAll, unmountDevice } from './danteNet'
import { recallScene, storeScene } from './scenes'
import { createDm7State, parseDm7State, type Dm7State } from './state'

const D2 = { unit: 1, model: 'Rio3224-D2' }
const D3 = { unit: 2, model: 'Rio3224-D3' }
const on = (list = [D2, D3]) => produce(createDm7State(), (d) => { mountOnline(d, list) })

describe('Device Mount (RM p.174-178)', () => {
  it('a Rio that joins the network takes the first free place, once', () => {
    const s = on()
    expect(s.dante.rack.slice(0, 3).map((x) => [x.unit, x.model])).toEqual([[1, 'Rio3224-D2'], [2, 'Rio3224-D3'], [0, '']])
    expect(s.dante.rack[0]).toMatchObject({ ins: 32, outs: 24, recall: true })
    expect(produce(s, (d) => { expect(mountOnline(d, [D2, D3])).toBe(false) })).toBe(s)
  })
  it('an unmounted Rio is silent and stays out till Refresh', () => {
    let s = produce(on(), (d) => unmountDevice(d, 0))
    expect(channelPort('dm7-1', 32, [1, 2], '', s.dante)).toBeNull()
    expect(channelPort('dm7-1', 64, [1, 2], '', s.dante)).toBe('Y2.1')
    expect(rioOutJacks([1], s.dante)).toEqual([])
    s = produce(s, (d) => { mountOnline(d, [D2, D3]) })
    expect(s.dante.rack[0].model).toBe('')
    s = produce(s, (d) => refresh(d, [D2, D3]))
    expect(s.dante.rack[0].unit).toBe(1)
    expect(channelPort('dm7-1', 32, [1], '', s.dante)).toBe('Y1.1')
  })
  it('Clear All unmounts every device', () => {
    const s = produce(on(), unmountAll)
    expect(s.dante.rack.every((x) => !x.model)).toBe(true)
    expect(channelPort('dm7-1', 64, [1, 2], '', s.dante)).toBeNull()
  })
  it('one UNIT ID is mounted once; a device mounted offline is Virtual, or a conflict when another model answers', () => {
    const s = on([D2])
    expect(selectable(s, 1, 1)).toBe(false)
    expect(selectable(s, 0, 1)).toBe(true)
    const v = produce(s, (d) => { mountDevice(d, 1, offlineDevice('Rio3224-D3', 5)) })
    expect(deviceStatus(v, v.dante.rack[1], [D2])).toBe('Virtual')
    expect(deviceStatus(v, v.dante.rack[0], [D2])).toBe('')
    expect(deviceStatus(v, v.dante.rack[1], [D2, { unit: 5, model: 'Rio3224-D' }])).toBe('Conflict')
    expect(controllable(v, v.dante.rack[1], [D2])).toBe(false)
  })
  it('a DVS has a label and ports of its own and no sound', () => {
    const s = produce(on([D2]), (d) => { mountDevice(d, 3, { model: 'DVS', unit: 0, label: 'Mac-DVS', ins: 64, outs: 64 }); patchIn(d, 1, 'S4.2') })
    expect(sourceText(s, 1)).toBe('Mac-DVS-002 (#4 DVS)')
    expect(channelPort('dm7-1', 32, [1], '', s.dante)).toBeNull()
  })
  it('a saved project without a rack opens as before, a broken one is repaired', () => {
    const old = JSON.parse(JSON.stringify(createDm7State())) as Dm7State
    for (const k of ['rack', 'ins', 'outs', 'off', 'rio'] as const) delete (old.dante as Partial<Dm7State['dante']>)[k]
    const s = parseDm7State(old)
    expect(channelPort('dm7-1', 32, [1], '', s.dante)).toBe('Y1.1')
    const bad = { ...old, dante: { ...old.dante, ins: ['Y1.99', 'x', 'Y2.3'], outs: { 'Y1.1': 999, 'Y1.2': 5, foo: 1 }, off: ['a', 3], rio: { 'Y1.1': { on: true, freq: 1e9, gain: 999, phantom: 1 } } } }
    const r = parseDm7State(bad).dante
    expect(r.ins.slice(0, 3)).toEqual(['', '', 'Y2.3'])
    expect(r.outs).toEqual({ 'Y1.2': 5 })
    expect(r.off).toEqual([3])
    expect(r.rio['Y1.1']).toEqual({ on: true, freq: 600, gain: 66, phantom: false })
  })
})

describe('DANTE PATCH (RM p.199-200)', () => {
  it('a source picked by hand, Clear All and Auto Setup', () => {
    let s = produce(on(), (d) => patchIn(d, 1, 'Y2.7'))
    expect(danteSource(s.dante, 1)).toBe('Y2.7')
    expect(channelPort('dm7-1', 32, [1, 2], '', s.dante)).toBe('Y2.7')
    expect(sourceText(s, 1)).toBe('Y002-007 (#2 Rio3224-D3)')
    s = produce(s, clearPatches)
    expect(channelPort('dm7-1', 33, [1, 2], '', s.dante)).toBeNull()
    expect(sourceText(s, 2)).toBe('----')
    s = produce(s, autoPatch)
    expect(channelPort('dm7-1', 33, [1, 2], '', s.dante)).toBe('Y1.2')
  })
  it('an output of a Rio plays the Dante output picked for it, or nothing', () => {
    const s = produce(on(), (d) => { patchOut(d, 0, 1, 40); patchOut(d, 0, 2, 0); patchOut(d, 0, 17, 3) })
    const j = Object.fromEntries(rioOutJacks([1], s.dante).map((x) => [x.jack, x.port]))
    expect(j['Y1.OUT1']).toBe(18 + 39)
    expect(j['Y1.OUT2']).toBeUndefined()
    expect(j['Y1.OUT3']).toBe(18 + 2)
    expect(j['Y1.OUT17']).toBe(18 + 2)
  })
  it('is locked with DANTE Control ID off or DANTE Patch By DANTE Controller', () => {
    const s = produce(on(), (d) => { d.dante.patchBy = 'DANTE Controller'; patchIn(d, 1, 'Y2.7'); d.dante.patchBy = 'This Console'; d.dante.consoleId = 0; patchOut(d, 0, 1, 9); clearPatches(d) })
    expect(s.dante.ins[0]).toBe('')
    expect(s.dante.outs).toEqual({})
  })
})

describe('the Rios\' head amps', () => {
  it('With Recall off: a scene leaves that Rio\'s head amps alone', () => {
    let s = on()
    s = produce(s, (d) => { storeScene(d, 1, 'a'); d.channels[32].gain = 30; d.channels[64].gain = 30; d.dante.rack[0].recall = false })
    s = produce(s, (d) => recallScene(d, 1))
    expect(s.channels[32].gain).toBe(30)
    expect(s.channels[64].gain).toBe(-6)
  })
  it('DANTE Control ID off: no head amp of a Rio is turned', () => {
    const a = produce(on(), (d) => { d.dante.consoleId = 0 })
    const b = produce(a, (d) => { d.channels[32].gain = 20; d.channels[0].gain = 20 })
    const c = keepHa(a, b)
    expect([c.channels[32].gain, c.channels[0].gain]).toEqual([-6, 20])
  })
  it('HPF and FREQUENCY are learnt from the Rio and given back; a head amp no channel takes too', () => {
    let s = on([{ unit: 5, model: 'Rio3224-D2' }])
    const own = (on: boolean) => Array.from({ length: 32 }, () => ({ on, freq: 100, gain: 12, phantom: true }))
    s = produce(s, (d) => learnRio(d, 5, own(true), false))
    s = produce(s, (d) => learnRio(d, 5, own(false), false))
    expect(s.dante.rio['Y5.1']).toEqual({ on: true, freq: 100, gain: 12, phantom: true })
    expect(rioOwn(s, 5)[0]).toMatchObject({ input: 0, on: true, freq: 100, ha: { gain: 12, phantom: true } })
    s = produce(s, (d) => patchIn(d, 1, 'Y5.1'))
    expect(rioOwn(s, 5)[0].ha).toBeNull()
  })
  it('a D2 starts with REMOTE ONLY, as its manual says; the others without', () => {
    expect(on().dante.rack.slice(0, 2).map((x) => x.only)).toEqual([true, false])
    expect(onlineDevice(D2).label).toMatch(/^Y001-Yamaha-Rio3224-D2-/)
  })
})

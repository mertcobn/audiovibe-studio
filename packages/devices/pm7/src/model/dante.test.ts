import { produce } from 'immer'
import { afterEach, describe, expect, it } from 'vitest'
import { danteInputs, danteOutputs, deviceList, deviceStatus, mountOnline, patchCols, patchRows, sourceText, SUPPORTED, syncOnly, usedSlots } from './dante'
import { learnRio, rioHpf } from './io'
import { menuKnobs } from './menus'
import { valueText } from '../ui/format'
import { recallScene, storeScene } from './scenes'
import { param } from './params'
import { pressButton } from './panel'
import { channelPort, rioOutJacks, setDanteRoutes } from './patch'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const online = [{ unit: 1, model: 'Rio3224-D3' }, { unit: 2, model: 'Rio3224-D' }]
const withRios = () => produce(createPm7State(), (d) => { d.online = online; mountOnline(d, online); d.patch.inputs.fill(''); Object.assign(d.ui, { popup: 'setup/hy', popupBay: 1 }) })
afterEach(() => setDanteRoutes(null, null))

describe('HY SLOT2: DEVICE RACK and DANTE PATCH (OM p.130-140)', () => {
  it('mounts the racks of the network in the first free places, in their UNIT ID blocks', () => {
    const s = withRios()
    expect(usedSlots(s)).toBe(2)
    expect(s.dante.rack[0]).toMatchObject({ model: 'Rio3224-D3', unit: 1, ins: 32, outs: 24 })
    expect(s.dante.rack[1]).toMatchObject({ model: 'Rio3224-D', unit: 2 })
    const ins = danteInputs(s)
    expect(ins[0]).toBe('Y1.1')
    expect(ins[31]).toBe('Y1.32')
    expect(ins[32]).toBe('Y2.1')
    expect(sourceText(s, s.dante.ins[33])).toBe('Y002-002')
    expect(danteOutputs(s).find((r) => r.unit === 2 && r.jack === 1)?.out).toBe(17)
  })
  it('routes the engine by the patch: DANTE 1 plays Y1.1 only while the Rio is mounted and online', () => {
    let s = withRios()
    setDanteRoutes(danteInputs(s), danteOutputs(s))
    expect(channelPort('pm7-1', [1, 2], 'DANTE 1', [])).toBe('Y1.1')
    expect(channelPort('pm7-1', [2], 'DANTE 1', [])).toBeNull()
    expect(rioOutJacks([1, 2]).find((j) => j.jack === 'Y2.OUT1')?.port).toBe(12 + 16)
    // NO ASSIGN on place 1: DANTE 1 is silent, and the Rio is not mounted again by itself
    s = run(s, 'dt-slot|0', 'dt-mount|0', 'dt-tab|NO ASSIGN', 'dt-ok|')
    expect(s.dante.rack[0].model).toBe('')
    expect(s.dante.off).toEqual([1])
    setDanteRoutes(danteInputs(s), danteOutputs(s))
    expect(channelPort('pm7-1', [1, 2], 'DANTE 1', [])).toBeNull()
    expect(produce(s, (d) => { mountOnline(d, online) }).dante.rack[0].model).toBe('')
    // REFRESH brings it back
    s = run(s, 'dt-refresh|')
    expect(s.dante.rack[0]).toMatchObject({ unit: 1, model: 'Rio3224-D3' })
  })
  it('DEVICE LIST mounts an online rack; one whose UNIT ID is mounted elsewhere cannot be (OK disabled)', () => {
    let s = run(withRios(), 'dt-clear|', 'over-ok|')
    expect(usedSlots(s)).toBe(0)
    s = run(s, 'dt-slot|5', 'dt-tab|DEVICE LIST', 'dt-pick|1', 'dt-ok|')
    expect(s.dante.rack[5]).toMatchObject({ unit: 2, model: 'Rio3224-D' })
    s = run(s, 'dt-slot|6', 'dt-tab|DEVICE LIST', 'dt-pick|1', 'dt-ok|')
    expect(s.dante.rack[6].model).toBe('')
  })
  it('SUPPORTED DEVICE mounts offline with a UNIT ID; DVS and MANUAL take a label typed on the keyboard', () => {
    let s = run(withRios(), 'dt-slot|3', 'dt-tab|SUPPORTED DEVICE', `dt-pick|${SUPPORTED.findIndex((m) => m.model === 'Rio1608-D2')}`)
    s = run(produce(s, (d) => { param(d, '', 'dt-unit')!.set(3) }), 'dt-ok|')
    expect(s.dante.rack[3]).toMatchObject({ model: 'Rio1608-D2', unit: 3, ins: 16, outs: 8 })
    s = run(s, 'dt-slot|4', 'dt-tab|MANUAL', 'type|D', 'type|A', 'type|W', 'dt-ok|')
    expect(s.dante.rack[4]).toMatchObject({ model: 'MANUAL', unit: 0, label: 'DAW', ins: 64, outs: 64 })
    // 32 + 32 + the Rio1608-D2's 16; a MANUAL rack has no UNIT ID block
    expect(danteInputs(s).filter(Boolean)).toHaveLength(80)
  })
  it('the INPUT patch: a crosspoint patches, touched again clears; with ID OFF it is DANTE CONTROLLER and fixed', () => {
    let s = run(withRios(), 'dt-patch|in', 'dt-cell|0|0')
    expect(s.dante.ins[0]).toBe('')
    s = run(s, 'dt-cell|0|5')
    expect(s.dante.ins[0]).toBe('Y1.6')
    s = run(s, 'close', 'dt-setup|', 'dt-id|0', 'dt-apply|', 'over-ok|')
    expect(s.dante.setup).toMatchObject({ id: 0, patchBy: 'DANTE CONTROLLER' })
    expect(run(s, 'dt-patch|in', 'dt-cell|0|5').dante.ins[0]).toBe('Y1.6')
    expect(run(s, 'dt-by|THIS CONSOLE').dante.setup.patchBy).toBe('DANTE CONTROLLER')
  })
  it('the OUTPUT patch has the card down and the racks across, as INPUT (online manual p.317-318)', () => {
    let s = withRios()
    expect(patchRows(s, 'out')).toHaveLength(144)
    expect(patchCols(s, 'out')).toHaveLength(48)
    expect(patchCols(s, 'out')[24]).toMatchObject({ slot: 1, no: 1 })
    // card output 40 to OUTPUT 3 of the first Rio: an output jack plays one of them, one of them plays into any number
    s = run(s, 'dt-patch|out', 'dt-cell|39|2', 'dt-cell|39|24')
    expect(s.dante.outs[0][2]).toBe(40)
    expect(s.dante.outs[1][0]).toBe(40)
    expect(s.ui.dt).toMatchObject({ row: 39, col: 24 })
    expect(run(s, 'dt-cell|39|2').dante.outs[0][2]).toBe(0)
  })
  it('the list and the bar jump, the knobs move the selection, the diagonal button patches as the knob turns', () => {
    let s = run(withRios(), 'dt-patch|in', 'dt-jump|row|132')
    expect(s.ui.dt).toMatchObject({ row: 132, top: 132 })
    s = run(s, 'dt-jump|col|32')
    expect(s.ui.dt).toMatchObject({ col: 32, left: 32 })
    s = run(s, 'dt-cont|start')
    s = produce(s, (d) => { param(d, '', 'dt-col')!.set(35) })
    expect(s.dante.ins.slice(132, 137)).toEqual(['Y2.1', 'Y2.2', 'Y2.3', 'Y2.4', ''])
    expect(run(s, 'dt-cont|undo').dante.ins[133]).toBe('')
    expect(run(s, 'dt-cont|ok').dante.ins[133]).toBe('Y2.2')
    s = run(s, 'dt-cont|ok', 'dt-unpatch|')
    expect(s.ui.over).toContain('Clear all patches?')
    expect(run(s, 'over-ok|').dante.ins.every((p) => !p)).toBe(true)
  })
  it('DEVICE LIST sorts by ID or by name; the state of a rack as its icon (online manual p.321)', () => {
    let s = run(withRios(), 'dt-slot|5')
    expect(deviceList(s).map((o) => o.unit)).toEqual([1, 2])
    s = run(s, 'dt-sort|name')
    expect(deviceList(s).map((o) => o.model)).toEqual(['Rio3224-D', 'Rio3224-D3'])
    expect(deviceStatus(s, s.dante.rack[0])).toBe('')
    s = produce(s, (d) => { d.online = [{ unit: 1, model: 'Rio3224-D2' }] })
    expect([deviceStatus(s, s.dante.rack[0]), deviceStatus(s, s.dante.rack[1])]).toEqual(['CONFLICT', 'VIRTUAL'])
    expect(deviceStatus(produce(s, (d) => { d.dante.setup.id = 0; d.online = online }), s.dante.rack[0])).toBe('NOT CTRL')
  })
  it('I/O DEVICE turns the head amp of the channel on a rack input, and × goes back to DANTE I/O DEVICE (OM p.140)', () => {
    let s = produce(withRios(), (d) => { d.patch.inputs[4] = 'DANTE 3' })
    s = run(s, 'dt-slot|0', 'dt-ha|0|0', 'io|phantom|DANTE 3')
    expect(s.channels[4].phantom).toBe(true)
    s = run(s, 'close')
    expect(s.ui.sub).toBe('dt-io|0')
  })
  it('DANTE SETUP: ID and SECONDARY PORT wait for APPLY, CANCEL puts them back; BIT, LATENCY and PREFERRED MASTER at once', () => {
    let s = run(withRios(), 'dt-setup|', 'dt-sec|REDUNDANT', 'dt-cancel|')
    expect(s.ui.dt.sec).toBe('DAISY CHAIN')
    s = run(s, 'dt-sec|REDUNDANT', 'dt-bit|32', 'dt-lat|0.5', 'dt-master|')
    expect(s.dante.setup).toMatchObject({ secondary: 'DAISY CHAIN', bit: 32, latency: 0.5, master: true })
    s = run(s, 'dt-apply|', 'over-ok|')
    expect(s.dante.setup.secondary).toBe('REDUNDANT')
  })
  it('keeps the rack and the patch through a save, but not a patch to a port that is not there', () => {
    const s = produce(withRios(), (d) => { d.dante.ins[100] = 'Y9.1' })
    const back = parsePm7State(JSON.parse(JSON.stringify(s)))
    expect(back.dante.rack[1].unit).toBe(2)
    expect(back.dante.ins[0]).toBe('Y1.1')
    expect(back.dante.ins[100]).toBe('')
  })
  it('I/O DEVICE has HPF and FREQUENCY of the rack input, in the steps of the Rio; kept in scenes and saves (OM p.140)', () => {
    let s = run(withRios(), 'dt-slot|0', 'dt-ha|0|1', 'io|rhpf|Y1.9')
    expect(menuKnobs(s)[2]).toContain('io:rfreq:Y1.9')
    s = produce(s, (d) => { const p = param(d, '', 'io:rfreq:Y1.9')!; p.set(p.step(2, false)) })
    expect(rioHpf(s, 1)).toEqual([{ input: 8, on: true, freq: 90 }])
    expect(valueText(s, '', 'io:rfreq:Y1.9')).toBe('90.0')
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).io.rio).toEqual({ 'Y1.9': { on: true, freq: 90 } })
    // what the Rio has is learnt once; its own panel's change goes over it
    s = produce(s, (d) => learnRio(d, 1, Array.from({ length: 32 }, () => ({ on: false, freq: 100 })), false))
    expect([s.io.rio['Y1.9'].freq, s.io.rio['Y1.1'].freq]).toEqual([90, 100])
    s = produce(s, (d) => learnRio(d, 1, Array.from({ length: 32 }, () => ({ on: false, freq: 100 })), true))
    expect(s.io.rio['Y1.9']).toEqual({ on: false, freq: 100 })
  })
  it('a recall brings the HPF and the gain of a rack back only with WITH RECALL on', () => {
    for (const recall of [true, false]) {
      let s = produce(withRios(), (d) => { d.patch.inputs[0] = 'DANTE 1'; d.channels[0].gain = 10; d.io.rio['Y1.1'] = { on: true, freq: 100 } })
      s = produce(s, (d) => { storeScene(d, 1, 'A', '') })
      s = produce(s, (d) => { d.channels[0].gain = 30; d.io.rio['Y1.1'] = { on: false, freq: 200 }; d.dante.rack[0].recall = recall })
      s = produce(s, (d) => { recallScene(d, 1) })
      expect([s.channels[0].gain, s.io.rio['Y1.1'].freq]).toEqual(recall ? [10, 100] : [30, 200])
    }
  })
  it('REMOTE ONLY: a D2 has it on once found, a D3 off; only with WITH RECALL on can it be touched', () => {
    const join = (before: typeof online, now: typeof online) => produce(createPm7State(), (d) => { d.online = now; mountOnline(d, now); syncOnly(d, before, now) })
    const list = [{ unit: 1, model: 'Rio3224-D2' }, { unit: 2, model: 'Rio3224-D3' }, { unit: 3, model: 'Rio3224-D' }]
    let s = join([], list)
    expect(s.dante.rack.slice(0, 3).map((x) => x.only)).toEqual([true, false, false])
    s = run(produce(s, (d) => { Object.assign(d.ui, { popup: 'setup/hy', popupBay: 1 }) }), 'dt-only|0', 'dt-only|1', 'dt-only|2')
    expect(s.dante.rack.slice(0, 3).map((x) => x.only)).toEqual([false, true, false])
    s = run(s, 'dt-recall|1', 'dt-only|1')
    expect(s.dante.rack[1].only).toBe(true)
    // a D3 that leaves starts over with it off
    s = produce(s, (d) => syncOnly(d, list, list.slice(0, 1)))
    expect(s.dante.rack[1].only).toBe(false)
  })
  it('DEVICE IDENTIFY asks for the chosen rack of the list', () => {
    const s = run(withRios(), 'dt-slot|5', 'dt-pick|1', 'dt-identify|')
    expect(s.ui.file).toBe('1 identify|2')
  })
})

import { produce } from 'immer'
import { afterEach, describe, expect, it } from 'vitest'
import { danteInputs, danteOutputs, mountOnline, sourceText, usedSlots } from './dante'
import { pressButton } from './panel'
import { channelPort, rioOutJacks, setDanteRoutes } from './patch'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const online = [{ unit: 1, model: 'Rio3224-D3' }, { unit: 2, model: 'Rio3224-D' }]
const withRios = () => produce(createPm7State(), (d) => { d.online = online; mountOnline(d, online); Object.assign(d.ui, { popup: 'setup/hy', popupBay: 1 }) })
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
    let s = run(withRios(), 'dt-slot|3', 'dt-tab|SUPPORTED DEVICE', 'dt-pick|3', 'dt-step|1|unit', 'dt-step|1|unit', 'dt-ok|')
    expect(s.dante.rack[3]).toMatchObject({ model: 'Rio1608-D2', unit: 3, ins: 16, outs: 8 })
    s = run(s, 'dt-slot|4', 'dt-tab|MANUAL', 'type|D', 'type|A', 'type|W', 'dt-ok|')
    expect(s.dante.rack[4]).toMatchObject({ model: 'MANUAL', unit: 0, label: 'DAW', ins: 32, outs: 32 })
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
})

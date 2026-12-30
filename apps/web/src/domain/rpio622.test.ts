import { describe, expect, it } from 'vitest'
import { addDevice, cableInto, connect, emptyWorkspace, needsSplitter, normalizeWorkspace, setDeviceState, sourceOutputs, toggleSource, type Workspace } from './workspace'
import { aesNumber, listeners, trackFeeds } from './listen'
import { cabledRios, networkBoxes, networkRacks, networkRios } from './units'
import { setupStatus } from './status'
import { deviceType } from './catalog'
import { layoutStage } from './stageLayout'
import { hotCables } from './stageSignal'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-26T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}
const on = () => true
const keys = (ws: Workspace) => setupStatus(ws).lines.map((l) => l.msg.key)

describe('Yamaha RPio622', () => {
  it('is a stage box in the catalog with its 96 connectors and its own drawings', () => {
    const t = deviceType('rpio622')
    expect(t).toMatchObject({ brand: 'Yamaha', model: 'RPio622', name: 'Yamaha RPio622', category: 'stagebox', idPrefix: 'rpio622' })
    expect(t.jacks).toHaveLength(96)
    expect(t.view).toEqual({ width: 3724, height: 3514 })
  })

  it('with a PM7 it takes the source and plays it into M1; its outputs feed the stage', () => {
    let ws = toggleSource(add(base(), 'pm7', 'rpio622', 'pa'), 'builtin')
    expect(cableInto(ws, 'rpio622-1:IN1')?.from).toBe(sourceOutputs(ws)[0])
    expect(trackFeeds(ws, 'pm7-1')[4]).toEqual({ track: 4, port: 'M1.5' })
    expect(keys(ws)).not.toContain('status.noRio')
    const r = connect(ws, 'rpio622-1:OUT3', 'pa-1:IN')
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
    expect(listeners(ws, 'pm7-1')[0].inputs).toEqual(['M1.OUT3'])
    expect([...hotCables(ws, { 'M1.OUT3': -10 })]).toEqual(['pa-1:IN'])
    expect(layoutStage(ws).plates.length).toBeGreaterThan(0)
  })

  it('its AES/EBU jacks: IN 1/2 is port 65, OUT 1/2 a jack of its own', () => {
    expect(['AESIN12', 'AESIN910', 'AESIN1112', 'IN5'].map(aesNumber)).toEqual([65, 73, 75, null])
    let ws = toggleSource(add(base(), 'pm7', 'rpio622'), 'builtin')
    ws = { ...ws, cables: [{ from: sourceOutputs(ws)[0], to: 'rpio622-1:AESIN12' }] }
    expect(trackFeeds(ws, 'pm7-1')).toEqual([{ track: 0, port: 'M1.65' }])
  })

  it('without a PM7 it hears nothing and stays off every network; a CL5 keeps its Rios', () => {
    const ws = toggleSource(add(base(), 'cl5', 'rpio622', 'rio3224d'), 'builtin')
    expect(cableInto(ws, 'rio3224d-1:IN1')?.from).toBe(sourceOutputs(ws)[0])
    expect(networkRacks(ws, on)).toEqual([])
    expect(cabledRios(ws, on).map((r) => r.device.id)).toEqual(['rio3224d-1'])
    expect(keys(toggleSource(add(base(), 'dm7', 'rpio622'), 'builtin'))).toContain('status.noRio')
  })

  it('next to an X32 without a PM7 it forces no splitter; a CL5 beside the PM7 takes the Rio over a splitter (30 Dec 2026)', () => {
    expect(needsSplitter(add(base(), 'x32', 'rpio622'))).toBe(false)
    const ws = toggleSource(add(base(), 'pm7', 'cl5', 'rpio622', 'rio3224d'), 'builtin')
    expect(cableInto(ws, 'splitter-1:IN1')?.from).toBe(sourceOutputs(ws)[0])
    expect(cableInto(ws, 'rpio622-1:IN1')?.from).toBe('splitter-1:A1')
    expect(cableInto(ws, 'rio3224d-1:IN1')?.from).toBe('splitter-1:B1')
  })

  it('has unit IDs of its own: M1 next to Rio Y1, a second one M2; S1 is not seen by the PM7', () => {
    let ws = add(base(), 'pm7', 'rio3224d', 'rpio622', 'rpio622')
    expect([...networkBoxes(ws, on)]).toEqual([['rio3224d-1', 'Y1'], ['rpio622-1', 'M1'], ['rpio622-2', 'M2']])
    expect(networkRios(ws, on)).toHaveLength(1)
    ws = setDeviceState(ws, 'rpio622-2', { ...(ws.deviceState!['rpio622-2'] as object), unitId: 9 })
    expect(networkRacks(ws, on).map((r) => r.unit)).toEqual([1])
    expect(normalizeWorkspace(ws).deviceState!['rpio622-2']).toMatchObject({ unitId: 9 })
  })
})

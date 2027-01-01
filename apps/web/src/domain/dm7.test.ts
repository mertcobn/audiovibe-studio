import { describe, expect, it } from 'vitest'
import { addDevice, addUploads, cableInto, connect, controlOf, controlOwner, emptyWorkspace, normalizeWorkspace, removeDevice, needsSplitter, setDeviceState, sourceOutputs, toggleSource, type Workspace } from './workspace'
import { trackFeeds } from './listen'
import { setupStatus } from './status'
import { deviceType } from './catalog'
import { deviceModel } from './deviceModels'
import { exportWorkspace, importWorkspace } from './fileFormat'
import { wiringSketch } from './sketch'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-19T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}

describe('Yamaha DM7', () => {
  it('is a mixer in the catalog with its 52 rear jacks and its own drawings', () => {
    const t = deviceType('dm7')
    expect(t).toMatchObject({ brand: 'Yamaha', model: 'DM7', name: 'Yamaha DM7', category: 'mixer', idPrefix: 'dm7' })
    expect(t.jacks).toHaveLength(52)
    expect(t.jacks.find((j) => j.id === 'OUT16')).toMatchObject({ label: 'OMNI OUT 16', direction: 'out', kind: 'analog' })
    expect(t.jacks.find((j) => j.id === 'AESIN12')).toMatchObject({ kind: 'aes', direction: 'in' })
    expect(t.view).toEqual({ width: 1668, height: 1050 })
    expect(t.rear).toEqual({ width: 1668, height: 686 })
    expect(deviceModel('dm7')?.type).toBe('dm7')
  })

  it('sources come from a Rio by default (Mert 19 Dec 2026): with no Rio nothing is plugged in, and the panel does not remark on it (Mert 30 Dec 2026)', () => {
    const ws = toggleSource(add(base(), 'dm7'), 'builtin')
    expect(cableInto(ws, 'dm7-1:IN1')).toBeUndefined()
    expect(setupStatus(ws).lines.filter((l) => l.led === 'warn')).toEqual([])
  })

  it('cabled by hand into the rear: the hand-plugged input is what it plays', () => {
    let ws = toggleSource(add(base(), 'dm7'), 'builtin')
    const r = connect(ws, sourceOutputs(ws)[4], 'dm7-1:IN5')
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
    // the hand-plugged input is a feed of the playing DM7, named by its cable end
    expect(trackFeeds(ws, 'dm7-1')).toEqual([{ track: 4, port: 'dm7-1:IN5' }])
  })

  it('with a Rio the source goes to the Rio (Dante), no splitter is forced', () => {
    const ws = toggleSource(add(base(), 'dm7', 'rio3224d'), 'builtin')
    expect(cableInto(ws, 'rio3224d-1:IN1')?.from).toBe(sourceOutputs(ws)[0])
    expect(cableInto(ws, 'dm7-1:IN1')).toBeUndefined()
    expect(needsSplitter(ws)).toBe(false)
    expect(ws.devices.some((d) => d.type === 'splitter32')).toBe(false)
  })

  it('too few Rio inputs for the source: the panel says how many channels are left out', () => {
    let ws = toggleSource(add(base(), 'dm7', 'rio3224d'), 'upload')
    ws = addUploads(ws, Array.from({ length: 40 }, (_, k) => ({ id: `u${k}`, name: `T${k}`, seconds: 10, sounding: 10 })) as never)
    const line = setupStatus(ws).lines.find((l) => l.msg.key === 'status.rioShort')
    expect(line?.msg.params).toEqual({ name: 'DM7 1', n: 8 })
  })

  it('X32 projects are unchanged: with no Rio the source still goes into its rear', () => {
    const ws = toggleSource(add(base(), 'x32'), 'builtin')
    expect(cableInto(ws, 'x32-1:IN1')).toBeDefined()
  })

  it('a broken saved DM7 opens as the factory console', () => {
    const ws = setDeviceState(add(base(), 'dm7'), 'dm7-1', { version: 1, channels: 'x' })
    const s = deviceModel('dm7')!.settings!.parse(ws.deviceState?.['dm7-1']) as { channels: unknown[] }
    expect(s.channels).toHaveLength(120)
  })
})

describe('Yamaha DM7 Control', () => {
  it('goes only with a DM7, one for each, and carries its number', () => {
    expect(addDevice(base(), 'dm7ctl')).toEqual({ ok: false, error: 'limit', limit: { scope: 'type', max: 0 } })
    expect(addDevice(add(base(), 'cl5'), 'dm7ctl').ok).toBe(false)
    let ws = add(base(), 'dm7', 'dm7ctl')
    expect(ws.devices.map((d) => d.id)).toEqual(['dm7-1', 'dm7ctl-1'])
    expect(addDevice(ws, 'dm7ctl').ok).toBe(false)
    ws = add(ws, 'dm7', 'dm7ctl')
    expect(controlOwner(ws, 'dm7ctl-2')?.id).toBe('dm7-2')
    ws = removeDevice(ws, 'dm7ctl-1')
    expect(controlOf(ws, 'dm7-1')).toBeUndefined()
    expect(controlOwner(ws, 'dm7ctl-2')?.id).toBe('dm7-2')
    expect(add(ws, 'dm7ctl').devices.at(-1)!.id).toBe('dm7ctl-1')
  })

  it('leaves with its DM7, and is not a mixer', () => {
    const ws = add(base(), 'dm7', 'dm7ctl', 'dm7', 'dm7ctl')
    expect(removeDevice(ws, 'dm7-1').devices.map((d) => d.id)).toEqual(['dm7-2', 'dm7ctl-2'])
    expect(addDevice(ws, 'cl5').ok).toBe(true)
    expect(wiringSketch(ws).columns.flat().map((n) => n.id)).toEqual(['dm7-1', 'dm7-2'])
  })

  it('a saved project keeps the pair, and drops a DM7 Control without its DM7', () => {
    const ws = add(base(), 'dm7', 'dm7ctl')
    expect(normalizeWorkspace(ws).devices).toEqual(ws.devices)
    expect(normalizeWorkspace({ ...ws, devices: ws.devices.slice(1) }).devices).toEqual([])
    const back = importWorkspace(exportWorkspace(ws), new Date())
    expect(back.ok && back.ws.devices).toEqual(ws.devices)
  })
})

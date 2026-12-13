import { describe, expect, it } from 'vitest'
import { DAW_DEVICE_ID, DAW_REF_GAIN, dawJacks, dawSource } from './daw'
import { addDevice, cableInto, dawChannelCount, connect, disconnect, emptyWorkspace, normalizeWorkspace, sourceDevices, toggleSource, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(r.error)
  return r
}
const withDevices = (...types: string[]) => types.reduce((ws, t) => add(ws, t).ws, base())

describe('DAW source (spec 2026-12-13-daw-eklentisi §6.1)', () => {
  it('jacks DAW 1..N with ids D1..', () => {
    const j = dawJacks(3)
    expect(j.map((x) => [x.id, x.label, x.direction])).toEqual([['D1', 'DAW 1', 'out'], ['D2', 'DAW 2', 'out'], ['D3', 'DAW 3', 'out']])
  })

  it('channel count: CL5 + 3 Rio3224 = 96', () => {
    expect(dawChannelCount(withDevices('cl5', 'rio3224d', 'rio3224d', 'rio3224d'))).toBe(96)
  })
  it('channel count: X32 only = 32', () => {
    expect(dawChannelCount(withDevices('x32'))).toBe(32)
  })
  it('channel count: two CL5 with 5 Rio = 144 (cap)', () => {
    expect(dawChannelCount(withDevices('cl5', 'cl5', 'rio3224d', 'rio3224d', 'rio3224d', 'rio3224d2', 'rio3224d2'))).toBe(144)
  })
  it('channel count: no mixer = 32', () => {
    expect(dawChannelCount(base())).toBe(32)
  })

  it('choosing DAW drops the site sounds and uploads and their cables', () => {
    let ws = toggleSource(withDevices('cl5', 'rio3224d'), 'builtin')
    expect(ws.cables.length).toBeGreaterThan(0)
    ws = toggleSource(ws, 'daw')
    expect(ws.sources).toEqual(['daw'])
    expect(sourceDevices(ws)).toEqual([{ id: DAW_DEVICE_ID, type: 'daw', label: 'DAW' }])
    expect(ws.cables.every((c) => c.from.startsWith('daw:'))).toBe(true)
    ws = toggleSource(ws, 'upload')
    expect(ws.sources).toEqual(['upload'])
    expect(ws.cables.some((c) => c.from.startsWith('daw:'))).toBe(false)
  })

  it('with one Rio: DAW 1..32 → Rio IN 1..32', () => {
    const r = add(withDevices('cl5'), 'rio3224d')
    const ws = toggleSource(r.ws, 'daw')
    const rio = r.device.id
    expect(cableInto(ws, `${rio}:IN1`)?.from).toBe('daw:D1')
    expect(cableInto(ws, `${rio}:IN32`)?.from).toBe('daw:D32')
    expect(ws.cables.filter((c) => c.from.startsWith('daw:'))).toHaveLength(32)
  })

  it('with X32 only: DAW n → X32 IN n', () => {
    const r = add(base(), 'x32')
    const ws = toggleSource(r.ws, 'daw')
    expect(cableInto(ws, `${r.device.id}:IN1`)?.from).toBe('daw:D1')
    expect(cableInto(ws, `${r.device.id}:IN32`)?.from).toBe('daw:D32')
  })

  it('with CL5 + Rio + X32: through the splitter, A n → Rio, B n → X32', () => {
    let ws = withDevices('cl5', 'rio3224d', 'x32')
    ws = toggleSource(ws, 'daw')
    const split = ws.devices.find((d) => d.type === 'splitter32')!
    const rio = ws.devices.find((d) => d.type === 'rio3224d')!
    const x32 = ws.devices.find((d) => d.type === 'x32')!
    expect(cableInto(ws, `${split.id}:IN1`)?.from).toBe('daw:D1')
    expect(cableInto(ws, `${rio.id}:IN1`)?.from).toBe(`${split.id}:A1`)
    expect(cableInto(ws, `${x32.id}:IN1`)?.from).toBe(`${split.id}:B1`)
  })

  it('a DAW cable the user moved is kept when a device is added', () => {
    const r = add(withDevices('cl5'), 'rio3224d')
    let ws = toggleSource(r.ws, 'daw')
    const rio = r.device.id
    // Move DAW 1 from IN 1 to IN 20 (IN 20 freed first).
    const d = disconnect(disconnect(ws, `${rio}:IN1`), `${rio}:IN20`)
    const c = connect(d, 'daw:D1', `${rio}:IN20`)
    if (!c.ok) throw new Error('connect')
    ws = add(c.ws, 'rio3224d').ws
    expect(ws.cables.some((x) => x.from === 'daw:D1' && x.to === `${rio}:IN20`)).toBe(true)
  })

  it('an old project with DAW keeps it now', () => {
    expect(normalizeWorkspace({ ...base(), sources: ['daw'] }).sources).toEqual(['daw'])
  })
})

describe('dawSource (the engine source while DAW is selected)', () => {
  it('has one channel per DAW jack, at unity on a factory head amp (-6 dB), nothing to load', async () => {
    const s = dawSource(3)
    expect(s.key).toBe('daw:3')
    expect(s.channels).toEqual([1, 2, 3].map((n) => ({ input: n, file: `daw${n}`, name: `DAW ${n}`, refGain: DAW_REF_GAIN })))
    expect(DAW_REF_GAIN).toBe(-6)
    expect(await s.load(0)).toBeNull()
    expect(s.live).toBe(true)
  })
})

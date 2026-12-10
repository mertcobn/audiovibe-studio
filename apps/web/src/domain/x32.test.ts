import { addDevice, addUploads, cableInto, connect, emptyWorkspace, toggleSource, type Workspace } from './workspace'
import { gainsToSet, startGain } from './uploads'
import { listeners, setHear, trackFeeds } from './listen'
import { deviceType } from './catalog'
import { deviceModel } from './deviceModels'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-11T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}

describe('Behringer X32', () => {
  it('is a mixer in the catalog with its rear-panel jacks and its own drawings', () => {
    const t = deviceType('x32')
    expect(t).toMatchObject({ brand: 'Behringer', model: 'X32', name: 'Behringer X32', category: 'mixer', idPrefix: 'x32' })
    expect(t.jacks).toHaveLength(62)
    expect(t.jacks.filter((j) => j.direction === 'in').map((j) => j.id)).toContain('AUXIN6')
    expect(t.jacks.find((j) => j.id === 'OUT15')).toMatchObject({ label: 'OUT 15', direction: 'out' })
    expect(t.view).toEqual({ width: 2250, height: 1320 })
    expect(t.rear).toEqual({ width: 2250, height: 560 })
    expect(deviceModel('x32')?.type).toBe('x32')
  })

  it('with no Rio the site\'s channels go straight into the X32: CH k → IN k', () => {
    const ws = toggleSource(add(base(), 'x32'), 'builtin')
    expect(cableInto(ws, 'x32-1:IN1')?.from).toBe('builtin:CH1')
    expect(cableInto(ws, 'x32-1:IN26')?.from).toBe('builtin:CH26')
    expect(trackFeeds(ws, 'x32-1')).toEqual(Array.from({ length: 26 }, (_, i) => ({ track: i, port: `x32-1:IN${i + 1}` })))
  })

  it('a Rio in the project still takes the source, as before', () => {
    const ws = toggleSource(add(base(), 'x32', 'rio3224d'), 'builtin')
    expect(cableInto(ws, 'rio3224d-1:IN1')?.from).toBe('builtin:CH1')
    expect(cableInto(ws, 'x32-1:IN1')).toBeUndefined()
  })

  it('uploads plug into the X32\'s free inputs in order', () => {
    let ws = toggleSource(add(base(), 'x32'), 'upload')
    ws = addUploads(ws, [{ id: 'a', name: 'Kick', seconds: 10 }, { id: 'b', name: 'Snare', seconds: 10 }] as never)
    expect(cableInto(ws, 'x32-1:IN1')?.from).toBe('upload:a')
    expect(cableInto(ws, 'x32-1:IN2')?.from).toBe('upload:b')
  })

  it('a track plugged into an AUX IN plays there; another mixer\'s inputs are not this one\'s', () => {
    let ws = add(base(), 'x32')
    ws = toggleSource(ws, 'builtin')
    ws = { ...ws, cables: ws.cables.filter((c) => c.to !== 'x32-1:IN3') }
    const r = connect(ws, 'builtin:CH3', 'x32-1:AUXIN2')
    if (!r.ok) throw new Error(r.error)
    expect(trackFeeds(r.ws, 'x32-1').find((f) => f.track === 2)?.port).toBe('x32-1:AUXIN2')
    expect(trackFeeds(r.ws, 'cl5-1').some((f) => f.port.startsWith('x32-1:'))).toBe(false)
  })

  it('a PA on OUT 16 / OUT 15 hears the X32\'s jacks', () => {
    let ws = add(base(), 'x32', 'pa', 'pa')
    for (const [from, to] of [['x32-1:OUT16', 'pa-1:IN'], ['x32-1:OUT15', 'pa-2:IN']]) {
      const r = connect(ws, from, to)
      if (!r.ok) throw new Error(r.error)
      ws = r.ws
    }
    ws = setHear(ws, 'stage')
    expect(listeners(ws, 'x32-1').map((l) => l.inputs)).toEqual([['OUT16'], ['OUT15']])
    expect(listeners(ws, 'cl5-1').map((l) => l.inputs)).toEqual([[null], [null]])
  })
})

describe('X32 starting gains of the user\'s own sounds', () => {
  it('a channel plugged into the X32 gets its gain once, on the X32 input', () => {
    const list = [{ id: 'a', name: 'Kick', seconds: 10, sounding: 10, peak: -6 }]
    const isX32 = (p: string) => p.startsWith('x32-1:')
    expect(gainsToSet(list, [{ track: 0, port: 'x32-1:IN1' }], isX32)).toEqual([{ id: 'a', ports: ['x32-1:IN1'], gain: startGain(-6) }])
    expect(gainsToSet([{ ...list[0], gainAt: ['x32-1:IN1'] }], [{ track: 0, port: 'x32-1:IN1' }], isX32)).toEqual([])
    expect(gainsToSet(list, [{ track: 0, port: 'x32-1:IN1' }])).toEqual([])
  })
})

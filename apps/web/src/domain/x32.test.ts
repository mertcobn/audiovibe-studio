import { addDevice, addUploads, cableInto, connect, emptyWorkspace, isRequiredSplitter, needsSplitter, normalizeWorkspace, removeDevice, toggleSource, type Workspace } from './workspace'
import { gainsToSet, startGain } from './uploads'
import { followMixer, listenOf, listeners, mixerHearing, phonesMixer, setHear, setPhones, soundTogether, trackFeeds } from './listen'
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
    expect(t.view).toEqual({ width: 2000, height: 1010 })
    expect(t.rear).toEqual({ width: 2250, height: 560 })
    expect(deviceModel('x32')?.type).toBe('x32')
  })

  it('with no Rio the site\'s channels go straight into the X32: CH k → IN k', () => {
    const ws = toggleSource(add(base(), 'x32'), 'builtin')
    expect(cableInto(ws, 'x32-1:IN1')?.from).toBe('builtin:CH1')
    expect(cableInto(ws, 'x32-1:IN26')?.from).toBe('builtin:CH26')
    expect(trackFeeds(ws, 'x32-1')).toEqual(Array.from({ length: 26 }, (_, i) => ({ track: i, port: `x32-1:IN${i + 1}` })))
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

// Mert, 11 Aralık 2026: CL5 FOH (Rio ile) + X32 monitör, sitenin sesleri: X32 sinyal alıyordu, Rio ve CL5 almıyordu.
// Gerçekte bir kaynağı iki konsola vermenin yolu splitter: A → Rio (CL5), B → X32.
describe('CL5 with a Rio and an X32 share the source through a splitter', () => {
  const through = (ws: Workspace, n: number) => [cableInto(ws, `splitter-1:IN${n}`)?.from, cableInto(ws, `rio3224d-1:IN${n}`)?.from, cableInto(ws, `x32-1:IN${n}`)?.from]

  it('adding a Rio to a project whose source plays straight into the X32 adds a splitter and wires it', () => {
    let ws = toggleSource(add(base(), 'cl5', 'x32'), 'builtin')
    expect(cableInto(ws, 'x32-1:IN1')?.from).toBe('builtin:CH1')
    ws = add(ws, 'rio3224d')
    expect(ws.devices.map((d) => d.type)).toEqual(['cl5', 'x32', 'rio3224d', 'splitter32'])
    expect(through(ws, 1)).toEqual(['builtin:CH1', 'splitter-1:A1', 'splitter-1:B1'])
    expect(through(ws, 26)).toEqual(['builtin:CH26', 'splitter-1:A26', 'splitter-1:B26'])
    // both consoles hear all 26 tracks
    expect(trackFeeds(ws, 'cl5-1').filter((f) => f.port.startsWith('Y'))).toHaveLength(26)
    expect(trackFeeds(ws, 'x32-1').filter((f) => f.port.startsWith('x32-1:'))).toHaveLength(26)
  })

  it('adding an X32 to a CL5 + Rio project does the same', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d'), 'builtin')
    ws = add(ws, 'x32')
    expect(ws.devices.filter((d) => d.type === 'splitter32')).toHaveLength(1)
    expect(through(ws, 5)).toEqual(['builtin:CH5', 'splitter-1:A5', 'splitter-1:B5'])
  })

  it('picking the source after the devices goes through a splitter too', () => {
    const ws = toggleSource(add(base(), 'x32', 'rio3224d'), 'builtin')
    expect(through(ws, 1)).toEqual(['builtin:CH1', 'splitter-1:A1', 'splitter-1:B1'])
  })

  it('a splitter added by hand to such a project takes the source over', () => {
    // a project saved before this fix: source straight into the X32, the Rio empty, no splitter
    let ws = toggleSource(add(base(), 'cl5', 'x32'), 'builtin')
    ws = { ...ws, devices: [...ws.devices, { id: 'rio3224d-1', type: 'rio3224d', label: 'Rio3224-D 1' }] }
    expect(cableInto(ws, 'rio3224d-1:IN1')).toBeUndefined()
    ws = add(ws, 'splitter32')
    expect(through(ws, 1)).toEqual(['builtin:CH1', 'splitter-1:A1', 'splitter-1:B1'])
  })

  it('the user\'s own sounds go through the splitter in order', () => {
    let ws = toggleSource(add(base(), 'x32'), 'upload')
    ws = addUploads(ws, [{ id: 'a', name: 'A', seconds: 10 }, { id: 'b', name: 'B', seconds: 10 }] as never)
    ws = add(ws, 'rio3224d')
    expect([cableInto(ws, 'splitter-1:IN1')?.from, cableInto(ws, 'splitter-1:IN2')?.from]).toEqual(['upload:a', 'upload:b'])
    expect(cableInto(ws, 'rio3224d-1:IN2')?.from).toBe('splitter-1:A2')
    expect(cableInto(ws, 'x32-1:IN2')?.from).toBe('splitter-1:B2')
  })

  it('cables the user moved by hand stay where they are', () => {
    let ws = toggleSource(add(base(), 'cl5', 'x32'), 'builtin')
    ws = { ...ws, cables: ws.cables.filter((c) => c.to !== 'x32-1:IN1') }
    const r = connect(ws, 'builtin:CH1', 'x32-1:AUXIN1')
    if (!r.ok) throw new Error(r.error)
    ws = add(r.ws, 'rio3224d')
    expect(cableInto(ws, 'x32-1:AUXIN1')?.from).toBe('builtin:CH1')
    // the splitter is still required, it just takes no cables
    expect(ws.devices.some((d) => d.type === 'splitter32')).toBe(true)
    expect(cableInto(ws, 'splitter-1:IN1')).toBeUndefined()
  })

  // Mert, 11 Aralık 2026: "kullanıcı bilmeyebilir, seçmek zorunlu olsun splitter"
  it('the splitter is required: it comes even with no source, and the last one cannot be taken out', () => {
    let ws = add(base(), 'cl5', 'rio3224d', 'x32')
    expect(needsSplitter(ws)).toBe(true)
    expect(ws.devices.filter((d) => d.type === 'splitter32')).toHaveLength(1)
    expect(isRequiredSplitter(ws, 'splitter-1')).toBe(true)
    expect(removeDevice(ws, 'splitter-1')).toBe(ws)
    // a second one can go; without the X32 the splitter is free again
    ws = add(ws, 'splitter32')
    expect(isRequiredSplitter(ws, 'splitter-2')).toBe(false)
    ws = removeDevice(ws, 'splitter-2')
    ws = removeDevice(ws, 'x32-1')
    expect(needsSplitter(ws)).toBe(false)
    expect(removeDevice(ws, 'splitter-1').devices.some((d) => d.type === 'splitter32')).toBe(false)
  })

  it('a project saved before (source straight into the X32, Rio empty) gets its splitter when opened', () => {
    let ws = toggleSource(add(base(), 'cl5', 'x32'), 'builtin')
    ws = { ...ws, devices: [...ws.devices, { id: 'rio3224d-1', type: 'rio3224d', label: 'Rio3224-D 1' }] }
    ws = normalizeWorkspace(ws)
    expect(through(ws, 1)).toEqual(['builtin:CH1', 'splitter-1:A1', 'splitter-1:B1'])
    expect(normalizeWorkspace(ws)).toBe(ws)
  })
})

// CL5 FOH + X32 MON: bir CL5 ile bir X32 birlikte çalmaz; çalan mikser ekrandaki (ya da FOH/MON'da seçilen).
// Kulaklık (PHONES) hep çalanınki; iki CL5'te olduğu gibi FOH/MON düğmesi mikseri değiştirir.
describe('FOH CL5 and monitor X32: listening', () => {
  const pair = () => add(toggleSource(add(base(), 'cl5', 'x32'), 'builtin'), 'rio3224d')

  it('the two cannot sound together; two CL5s can', () => {
    expect(soundTogether(pair())).toBe(false)
    expect(soundTogether(add(base(), 'cl5', 'cl5'))).toBe(true)
    expect(soundTogether(add(base(), 'x32'))).toBe(true)
  })

  it('the mixer that plays is heard on PHONES even when the other one is picked', () => {
    const ws = setPhones(pair(), 'cl5-1')
    expect(mixerHearing(ws, 'x32-1').hear).toBe('phones')
    expect(mixerHearing(ws, 'cl5-1').hear).toBe('phones')
  })

  it('opening a mixer tab makes it the PHONES that is heard (FOH / MON follow)', () => {
    let ws = pair()
    expect(phonesMixer(ws)).toBe('cl5-1')
    ws = followMixer(ws, 'x32-1')
    expect(phonesMixer(ws)).toBe('x32-1')
    expect(listenOf(ws).hear).toBe('phones')
    // stage listening stays on the stage
    ws = followMixer(setHear(ws, 'stage'), 'cl5-1')
    expect(listenOf(ws).hear).toBe('stage')
    expect(phonesMixer(ws)).toBe('cl5-1')
  })

  it('two CL5s keep the picked PHONES when a tab opens', () => {
    const ws = setPhones(add(base(), 'cl5', 'cl5'), 'cl5-2')
    expect(followMixer(ws, 'cl5-1')).toBe(ws)
  })
})

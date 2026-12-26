import { addDevice, addUploads, cableInto, connect, emptyWorkspace, isRequiredSplitter, normalizeWorkspace, removeDevice, toggleSource, type Workspace } from './workspace'
import { trackFeeds } from './listen'

// Mert, 26 Aralık 2026: üçüncü mikser kayıt mikseri (REC); Yamaha sinyali Rio'dan, X32 splitter'dan alır.
const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-26T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}
const site = (...types: string[]) => toggleSource(add(base(), ...types), 'builtin')
const splitters = (ws: Workspace) => ws.devices.filter((d) => d.type === 'splitter32').map((d) => d.id)
/** How many of the source's tracks reach a mixer: at its Rios / racks or its own rear jacks. */
const heard = (ws: Workspace, mixer: string, port: RegExp = mixer.startsWith('x32') ? new RegExp(`^${mixer}:`) : /^Y/) =>
  new Set(trackFeeds(ws, mixer).filter((f) => port.test(f.port)).map((f) => f.track)).size

describe('the third mixer gets the source by itself', () => {
  it('a Yamaha takes it from the Rio: no new cable, no splitter', () => {
    const two = site('cl5', 'dm7', 'rio3224d')
    const ws = add(two, 'cl5')
    expect(ws.cables).toEqual(two.cables)
    expect(splitters(ws)).toEqual([])
    expect(heard(ws, 'cl5-2')).toBe(26)
  })

  it('an X32 next to two Yamahas takes it from a splitter', () => {
    const ws = add(site('cl5', 'dm7', 'rio3224d'), 'x32')
    expect(splitters(ws)).toEqual(['splitter-1'])
    expect(cableInto(ws, 'x32-1:IN5')?.from).toBe('splitter-1:B5')
    expect([heard(ws, 'cl5-1'), heard(ws, 'x32-1')]).toEqual([26, 26])
  })

  it('a second X32 takes it from a second splitter behind the first one', () => {
    const ws = add(site('cl5', 'rio3224d', 'x32'), 'x32')
    expect(splitters(ws)).toEqual(['splitter-1', 'splitter-2'])
    expect(cableInto(ws, 'rio3224d-1:IN3')?.from).toBe('splitter-1:A3')
    expect(cableInto(ws, 'splitter-2:IN3')?.from).toBe('splitter-1:B3')
    expect(cableInto(ws, 'x32-1:IN3')?.from).toBe('splitter-2:A3')
    expect(cableInto(ws, 'x32-2:IN3')?.from).toBe('splitter-2:B3')
    expect([heard(ws, 'cl5-1'), heard(ws, 'x32-1'), heard(ws, 'x32-2')]).toEqual([26, 26, 26])
    expect(normalizeWorkspace(ws)).toBe(ws)
  })

  it.each([
    [['x32', 'x32', 'x32']],
    [['x32', 'x32', 'cl5', 'rio3224d']],
    [['x32', 'cl5', 'rio3224d', 'x32']],
    [['rio3224d', 'x32', 'x32', 'dm7']],
  ])('every order works: %s', (types) => {
    for (const ws of [add(toggleSource(base(), 'builtin'), ...types), site(...types)]) {
      for (const d of ws.devices) if (/^(x32|cl5|dm7)/.test(d.id)) expect([d.id, heard(ws, d.id)]).toEqual([d.id, 26])
    }
  })

  it('cables moved by hand keep their place when the third mixer comes', () => {
    let ws = site('cl5', 'rio3224d', 'x32')
    ws = { ...ws, cables: ws.cables.filter((c) => c.to !== 'x32-1:IN1') }
    const r = connect(ws, 'splitter-1:B1', 'x32-1:AUXIN2')
    if (!r.ok) throw new Error(r.error)
    ws = add(r.ws, 'x32')
    expect(cableInto(ws, 'x32-1:AUXIN2')?.from).toBe('splitter-2:A1')
    expect(trackFeeds(ws, 'x32-1')).toContainEqual({ track: 0, port: 'x32-1:AUXIN2' })
    expect(heard(ws, 'x32-2')).toBe(26)
  })

  it('sounds uploaded later, or another source, reach all three', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d', 'x32', 'x32'), 'upload')
    ws = addUploads(ws, [{ id: 'a', name: 'A', seconds: 1 }] as never)
    ws = addUploads(ws, [{ id: 'b', name: 'B', seconds: 1 }] as never)
    expect([heard(ws, 'cl5-1'), heard(ws, 'x32-1'), heard(ws, 'x32-2')]).toEqual([2, 2, 2])
    ws = toggleSource(ws, 'builtin')
    expect([heard(ws, 'cl5-1'), heard(ws, 'x32-1'), heard(ws, 'x32-2')]).toEqual([26, 26, 26])
  })

  it('a PM7 keeps its RPio622; the Rio of the others is fed through a splitter', () => {
    const ws = add(site('pm7', 'rpio622'), 'dm7', 'cl5', 'rio3224d')
    expect(heard(ws, 'pm7-1', /^M/)).toBe(26)
    expect(heard(ws, 'cl5-1')).toBe(26)
    expect(cableInto(ws, 'rpio622-1:IN1')?.from).toBe('splitter-1:A1')
    expect(cableInto(ws, 'rio3224d-1:IN1')?.from).toBe('splitter-1:B1')
  })
})

describe('taking a mixer or a splitter out again', () => {
  it('as many splitters as the mixers need stay', () => {
    const ws = site('cl5', 'rio3224d', 'x32', 'x32')
    expect(isRequiredSplitter(ws, 'splitter-1')).toBe(true)
    expect(isRequiredSplitter(ws, 'splitter-2')).toBe(true)
  })

  it.each([['x32-1', 'splitter-1'], ['x32-1', 'splitter-2'], ['x32-2', 'splitter-1'], ['x32-2', 'splitter-2']])('without %s, %s can go and the others still hear', (mixer, splitter) => {
    let ws = removeDevice(site('cl5', 'rio3224d', 'x32', 'x32'), mixer)
    const left = mixer === 'x32-1' ? 'x32-2' : 'x32-1'
    expect([heard(ws, 'cl5-1'), heard(ws, left)]).toEqual([26, 26])
    ws = removeDevice(ws, splitter)
    expect(splitters(ws)).toHaveLength(1)
    expect([heard(ws, 'cl5-1'), heard(ws, left)]).toEqual([26, 26])
  })
})

it('a saved project with two mixers opens as it was left', () => {
  const ws = { ...toggleSource(add(base(), 'x32'), 'builtin') }
  const old = { ...ws, devices: [...ws.devices, { id: 'x32-2', type: 'x32', label: 'X32 2' }] }
  expect(normalizeWorkspace(old)).toBe(old)
})

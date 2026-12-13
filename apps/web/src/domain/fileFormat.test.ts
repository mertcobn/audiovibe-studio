import { exportWorkspace, FORMAT, importWorkspace } from './fileFormat'
import { addDevice, connect, emptyWorkspace, renameDevice, type Workspace } from './workspace'

const now = new Date('2026-12-09T10:00:00.000Z')

function sample(): Workspace {
  let ws = emptyWorkspace({ id: 'orig', kind: 'project', name: '13 Aralık · XX konseri', now: '2026-12-08T00:00:00.000Z', notes: 'Soundcheck 15:00' })
  const r = addDevice(ws, 'rio3224d3'); if (!r.ok) throw new Error(); ws = r.ws
  const i = addDevice(ws, 'iem'); if (!i.ok) throw new Error(); ws = i.ws
  ws = renameDevice(ws, i.device.id, 'Vokal IEM')
  const c = connect(ws, `${r.device.id}:OUT1`, `${i.device.id}:L`); if (!c.ok) throw new Error(); ws = c.ws
  return ws
}

it('export writes app, version and content', () => {
  const data = JSON.parse(exportWorkspace(sample()))
  expect(data).toMatchObject({ app: FORMAT.app, version: FORMAT.version, kind: 'project', name: '13 Aralık · XX konseri', notes: 'Soundcheck 15:00' })
  expect(data.id).toBeUndefined()
})

it('round-trip keeps devices, names and cables with a new id', () => {
  const ws = sample()
  const r = importWorkspace(exportWorkspace(ws), now, 'new-id')
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.ws.id).toBe('new-id')
  expect(r.ws.name).toBe(ws.name)
  expect(r.ws.devices).toEqual(ws.devices)
  expect(r.ws.cables).toEqual(ws.cables)
  expect(r.ws.createdAt).toBe(now.toISOString())
  expect(r.ws.updatedAt).toBe(now.toISOString())
})

describe('parse rejects garbage', () => {
  it.each([
    ['{', { key: 'importError.unreadable' }],
    ['null', { key: 'importError.foreign' }],
    ['[]', { key: 'importError.foreign' }],
    ['{"app":"x"}', { key: 'importError.foreign' }],
    ['{"app":"cl5-demo-learning","version":1}', { key: 'importError.foreign' }],
    ['{"app":"audiovibe-workspace","version":2}', { key: 'importError.newer' }],
    ['{"app":"audiovibe-workspace","version":1,"kind":"project","name":"a","devices":[{"id":"dm3-1","type":"dm3","label":"DM3"}],"cables":[]}', { key: 'importError.unknownDevice', params: { type: 'dm3' } }],
    ['{"app":"audiovibe-workspace","version":1,"kind":"project","name":"a","devices":"x","cables":[]}', { key: 'importError.broken' }],
  ])('%s', (text, error) => {
    expect(importWorkspace(text, now, 'n')).toEqual({ ok: false, error })
  })

  it('rejects a cable to a missing jack', () => {
    const data = JSON.parse(exportWorkspace(sample()))
    data.cables.push({ from: 'rio3224d3-1:OUT2', to: 'ghost-1:L' })
    expect(importWorkspace(JSON.stringify(data), now, 'n')).toEqual({ ok: false, error: { key: 'importError.broken' } })
  })

  it('rejects files over the device limits', () => {
    const data = JSON.parse(exportWorkspace(sample()))
    data.devices = Array.from({ length: 16 }, (_, k) => ({ id: `iem-${k + 1}`, type: 'iem', label: `IEM ${k + 1}` }))
    data.cables = []
    expect(importWorkspace(JSON.stringify(data), now, 'n')).toEqual({ ok: false, error: { key: 'importError.tooMany' } })
  })
})

it('round-trip keeps the audio sources', () => {
  const ws = { ...sample(), sources: ['upload'] as Workspace['sources'] }
  const r = importWorkspace(exportWorkspace(ws), now, 'x')
  expect(r.ok && r.ws.sources).toEqual(['upload'])
})

it('an older file with a band device imports with the built-in source', () => {
  const file = JSON.stringify({
    app: FORMAT.app, version: 1, kind: 'project', name: 'Eski', notes: '',
    devices: [{ id: 'rio3224d-1', type: 'rio3224d', label: 'Rio' }, { id: 'band-1', type: 'band-multitrack', label: 'Band' }],
    cables: [{ from: 'band-1:OUT1', to: 'rio3224d-1:IN1' }],
  })
  const r = importWorkspace(file, now, 'x')
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.ws.devices.map((d) => d.type)).toEqual(['rio3224d'])
  expect(r.ws.cables).toHaveLength(26)
  expect(r.ws.cables[0]).toEqual({ from: 'builtin:CH1', to: 'rio3224d-1:IN1' })
  expect(r.ws.sources).toEqual(['builtin'])
})

it('unknown source names in a file are dropped', () => {
  const file = JSON.stringify({ app: FORMAT.app, version: 1, kind: 'work', name: 'A', notes: '', devices: [], cables: [], sources: ['upload', 'radio', 7] })
  const r = importWorkspace(file, now, 'x')
  expect(r.ok && r.ws.sources).toEqual(['upload'])
})

it('DAW in a file is kept (13 Dec 2026: DAW plugin); with the site sounds only one stays', () => {
  const file = (sources: unknown[]) => JSON.stringify({ app: FORMAT.app, version: 1, kind: 'work', name: 'A', notes: '', devices: [], cables: [], sources })
  const a = importWorkspace(file(['daw']), now, 'x')
  expect(a.ok && a.ws.sources).toEqual(['daw'])
  const b = importWorkspace(file(['builtin', 'daw']), now, 'x')
  expect(b.ok && b.ws.sources).toEqual(['builtin'])
})

it('round-trip keeps device state of the devices in the file, drops others', () => {
  const c = addDevice(sample(), 'cl5')
  if (!c.ok) throw new Error()
  const ws = { ...c.ws, deviceState: { 'cl5-1': { app: 'cl5-demo-learning', v: 1 }, 'ghost-1': { x: 1 } } }
  const r = importWorkspace(exportWorkspace(ws), now, 'x')
  expect(r.ok && r.ws.deviceState).toEqual({ 'cl5-1': { app: 'cl5-demo-learning', v: 1 } })
})

it('an older file with a Rio-to-Rio cable imports without that cable', () => {
  const file = JSON.stringify({
    app: FORMAT.app, version: 1, kind: 'project', name: 'Eski', notes: '', sources: [],
    devices: [{ id: 'rio3224d-1', type: 'rio3224d', label: 'Rio' }, { id: 'rio3224d2-1', type: 'rio3224d2', label: 'Rio 2' }, { id: 'iem-1', type: 'iem', label: 'IEM' }],
    cables: [{ from: 'rio3224d-1:OUT1', to: 'rio3224d2-1:IN1' }, { from: 'rio3224d-1:OUT2', to: 'iem-1:L' }],
  })
  const r = importWorkspace(file, now, 'x')
  expect(r.ok).toBe(true)
  if (r.ok) expect(r.ws.cables).toEqual([{ from: 'rio3224d-1:OUT2', to: 'iem-1:L' }])
})

it('a file with the site\'s sounds chosen and a Rio comes with the 26 channels plugged', () => {
  const file = JSON.stringify({
    app: FORMAT.app, version: 1, kind: 'project', name: 'Yeni', notes: '', sources: ['builtin'],
    devices: [{ id: 'rio3224d-1', type: 'rio3224d', label: 'Rio' }], cables: [],
  })
  const r = importWorkspace(file, now, 'x')
  expect(r.ok && r.ws.cables.length).toBe(26)
})

it('round-trip keeps what is listened to', () => {
  const ws: Workspace = { ...sample(), listen: { hear: 'stage', on: ['iem-1'], side: {} } }
  const r = importWorkspace(exportWorkspace(ws), now, 'x')
  expect(r.ok && r.ws.listen).toEqual({ hear: 'stage', on: ['iem-1'], side: {} })
})

// Güvenlik taraması (13 Aralık 2026): hesap notu 20 000 karakterle sınırlar; uzun notlu proje hesaba yazılamıyordu.
it('import cuts notes at the account limit', () => {
  const text = exportWorkspace({ ...sample(), notes: 'x'.repeat(4_900_000) })
  const r = importWorkspace(text, now, 'new')
  expect(r.ok && r.ws.notes.length).toBe(20000)
})

import { exportWorkspace, importWorkspace } from './fileFormat'
import { readStored } from './stored'
import { addDevice, allDevices, cableInto, connect, disconnect, emptyWorkspace, limitFor, moveDevice, normalizeWorkspace, isReady, removeDevice, renameDevice, setDeviceState, SOURCE_DEVICE_ID, toggleSource, type Workspace } from './workspace'

function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(r.error)
  return r
}

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-08T00:00:00.000Z' })

it('three mixers allowed (FOH, MON, REC), the fourth hits the limit', () => {
  let ws = add(base(), 'cl5').ws
  ws = add(ws, 'cl5').ws
  ws = add(ws, 'x32').ws
  expect(addDevice(ws, 'cl5')).toEqual({ ok: false, error: 'limit', limit: { scope: 'category', max: 3 } })
})

it('each Rio model max 3, all stage boxes max 8 (CL5 REMOTE HA)', () => {
  let ws = base()
  for (let i = 0; i < 3; i++) ws = add(ws, 'rio3224d').ws
  expect(addDevice(ws, 'rio3224d')).toEqual({ ok: false, error: 'limit', limit: { scope: 'type', max: 3 } })
  ws = add(ws, 'rio3224d3').ws
  ws = add(ws, 'rio3224d3').ws
  ws = add(ws, 'rio3224d3').ws
  ws = add(ws, 'rio3224d2').ws
  ws = add(ws, 'rio3224d2').ws
  expect(ws.devices.filter((d) => d.type.startsWith('rio'))).toHaveLength(8)
  expect(addDevice(ws, 'rio3224d2')).toEqual({ ok: false, error: 'limit', limit: { scope: 'category', max: 8 } })
})

it('IEMs (with tonmeister) max 8; wedges max 8 (Mert, 13 Dec 2026: halved)', () => {
  let ws = base()
  for (let i = 0; i < 7; i++) ws = add(ws, 'iem').ws
  ws = add(ws, 'tonmeister').ws
  expect(addDevice(ws, 'iem')).toMatchObject({ ok: false, error: 'limit' })
  for (let i = 0; i < 8; i++) ws = add(ws, 'wedge').ws
  expect(ws.devices.filter((d) => d.type === 'wedge')).toHaveLength(8)
  expect(addDevice(ws, 'wedge')).toEqual({ ok: false, error: 'limit', limit: { scope: 'type', max: 8 } })
})

describe('splitters max 4 (Mert, 1 Jan 2027)', () => {
  const withSplitters = (n: number): Workspace => ({
    ...base(),
    devices: Array.from({ length: n }, (_, k) => ({ id: `splitter-${k + 1}`, type: 'splitter32', label: `Splitter ${k + 1}` })),
    cables: [{ from: 'splitter-1:A1', to: `splitter-${n}:IN1` }],
    deviceState: { [`splitter-${n}`]: { kept: true } },
  })

  it('the fifth hits the limit; removing one makes room', () => {
    let ws = base()
    for (let i = 0; i < 4; i++) ws = add(ws, 'splitter32').ws
    expect(addDevice(ws, 'splitter32')).toEqual({ ok: false, error: 'limit', limit: { scope: 'type', max: 4 } })
    expect(addDevice(removeDevice(ws, 'splitter-4'), 'splitter32').ok).toBe(true)
  })

  it('an older project with six opens whole, but takes no more', () => {
    const out = normalizeWorkspace(withSplitters(6))
    expect(out.devices).toHaveLength(6)
    expect(out.cables).toEqual([{ from: 'splitter-1:A1', to: 'splitter-6:IN1' }])
    expect(out.deviceState).toEqual({ 'splitter-6': { kept: true } })
    expect(addDevice(out, 'splitter32').ok).toBe(false)
  })

  it('an older file with six imports whole', () => {
    const r = importWorkspace(exportWorkspace(withSplitters(6)), new Date(), 'x')
    expect(r.ok && r.ws.devices).toHaveLength(6)
    expect(r.ok && r.ws.cables).toHaveLength(1)
  })

  it('the largest setup still gets every splitter it needs', () => {
    let ws = toggleSource(add(base(), 'rio3224d').ws, 'builtin')
    for (let i = 0; i < 3; i++) ws = add(ws, 'x32').ws
    expect(ws.devices.filter((d) => d.type === 'splitter32')).toHaveLength(3)
    for (const x of ['x32-1', 'x32-2', 'x32-3']) expect(ws.cables.some((c) => c.to === `${x}:IN1`)).toBe(true)
  })
})

it('limitFor tells the UI why add is disabled', () => {
  let ws = base()
  for (let i = 0; i < 3; i++) ws = add(ws, 'rio3224d').ws
  expect(limitFor(ws, 'rio3224d')).toEqual({ scope: 'type', max: 3 })
  expect(limitFor(ws, 'iem')).toBeNull()
})

it('renameDevice sets a custom label, keeps id and cables', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const iem = add(ws, 'iem'); ws = iem.ws
  const r = connect(ws, `${rio.device.id}:OUT1`, `${iem.device.id}:L`)
  if (!r.ok) throw new Error()
  ws = renameDevice(r.ws, iem.device.id, '  Vokal monitörü  ')
  expect(ws.devices.find((d) => d.id === iem.device.id)?.label).toBe('Vokal monitörü')
  expect(ws.cables).toHaveLength(1)
  // Boş ad yok sayılır, çok uzun ad kısaltılır.
  expect(renameDevice(ws, iem.device.id, '   ').devices[1].label).toBe('Vokal monitörü')
  expect(renameDevice(ws, iem.device.id, 'x'.repeat(100)).devices[1].label).toHaveLength(40)
})


it('labels count up per type', () => {
  let ws = base()
  const a = add(ws, 'iem'); ws = a.ws
  const b = add(ws, 'iem'); ws = b.ws
  const c = add(ws, 'rio3224d')
  expect(a.device.label).toBe('IEM 1')
  expect(b.device.label).toBe('IEM 2')
  expect(c.device.label).toBe('Rio3224-D 1')
  expect(new Set([a.device.id, b.device.id, c.device.id]).size).toBe(3)
})




describe('connect', () => {
  function rig() {
    let ws = base()
    const rio = add(ws, 'rio3224d'); ws = rio.ws
    const iem = add(ws, 'iem'); ws = iem.ws
    const cl5 = add(ws, 'cl5'); ws = cl5.ws
    return { ws, rio: rio.device.id, iem: iem.device.id, cl5: cl5.device.id }
  }

  it('connects an output to a free input', () => {
    const { ws, rio, iem } = rig()
    const r = connect(ws, `${rio}:OUT1`, `${iem}:L`)
    expect(r.ok).toBe(true)
    if (r.ok) expect(cableInto(r.ws, `${iem}:L`)).toEqual({ from: `${rio}:OUT1`, to: `${iem}:L` })
  })

  it('connect refuses a used input', () => {
    const { ws, rio, iem } = rig()
    const first = connect(ws, `${rio}:OUT1`, `${iem}:L`)
    if (!first.ok) throw new Error()
    expect(connect(first.ws, `${rio}:OUT2`, `${iem}:L`)).toEqual({ ok: false, error: 'used' })
    expect(cableInto(first.ws, `${iem}:L`)?.from).toBe(`${rio}:OUT1`)
  })

  it('an output takes only one cable (use a splitter to feed two inputs)', () => {
    const { ws, rio, iem } = rig()
    const first = connect(ws, `${rio}:OUT1`, `${iem}:L`)
    if (!first.ok) throw new Error()
    expect(connect(first.ws, `${rio}:OUT1`, `${iem}:R`)).toEqual({ ok: false, error: 'used' })
  })

  it('splitter feeds one source channel to two Rios', () => {
    let ws = toggleSource(base(), 'builtin')
    for (const t of ['splitter32', 'rio3224d', 'rio3224d2']) ws = add(ws, t).ws
    ws = { ...ws, cables: [] }
    for (const [from, to] of [['builtin:CH1', 'splitter-1:IN1'], ['splitter-1:A1', 'rio3224d-1:IN1'], ['splitter-1:B1', 'rio3224d2-1:IN1']]) {
      const r = connect(ws, from, to)
      if (!r.ok) throw new Error(r.error)
      ws = r.ws
    }
    expect(ws.cables).toHaveLength(3)
  })

  it('cables follow the signal: source → splitter/Rio IN, Rio OUT → stage; never Rio to Rio', () => {
    let { ws, rio, iem } = rig()
    ws = add(ws, 'rio3224d2').ws
    ws = add(ws, 'wedge').ws
    ws = add(ws, 'splitter32').ws
    expect(connect(ws, `${rio}:OUT1`, 'rio3224d2-1:IN1')).toEqual({ ok: false, error: 'wrong' })
    expect(connect(ws, `${rio}:OUT1`, 'splitter-1:IN1')).toEqual({ ok: false, error: 'wrong' })
    expect(connect(ws, 'splitter-1:A1', `${iem}:L`)).toEqual({ ok: false, error: 'wrong' })
    expect(connect(ws, 'splitter-1:A1', 'wedge-1:IN').ok).toBe(false)
    expect(connect(ws, `${rio}:OUT1`, 'wedge-1:IN').ok).toBe(true)
  })

  it('connect refuses out→out', () => {
    const { ws, rio } = rig()
    expect(connect(ws, `${rio}:OUT1`, `${rio}:OUT2`)).toEqual({ ok: false, error: 'direction' })
    expect(connect(ws, `${rio}:IN1`, `${rio}:IN2`)).toEqual({ ok: false, error: 'direction' })
  })

  it('a Rio AES/EBU OUT, the CL5 OMNI OUT and DIGITAL OUT take a cable', () => {
    const { ws, rio, iem, cl5 } = rig()
    expect(connect(ws, `${rio}:OUT17`, `${iem}:L`).ok).toBe(true)
    expect(connect(ws, `${cl5}:DIGOUT`, `${iem}:L`).ok).toBe(true)
    expect(connect(ws, `${cl5}:OMNIOUT1`, `${iem}:R`).ok).toBe(true)
  })

  it('connect refuses unknown device or jack', () => {
    const { ws, rio, iem } = rig()
    expect(connect(ws, `nope:OUT1`, `${iem}:L`)).toEqual({ ok: false, error: 'unknown' })
    expect(connect(ws, `${rio}:OUT99`, `${iem}:L`)).toEqual({ ok: false, error: 'unknown' })
    expect(connect(ws, 'garbage', `${iem}:L`)).toEqual({ ok: false, error: 'unknown' })
  })

  it('does not mutate its input', () => {
    const { ws, rio, iem } = rig()
    const before = JSON.stringify(ws)
    connect(ws, `${rio}:OUT1`, `${iem}:L`)
    expect(JSON.stringify(ws)).toBe(before)
  })
})

it('removeDevice drops its cables', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const iem = add(ws, 'iem'); ws = iem.ws
  ws = add(ws, 'wedge').ws
  const r = connect(ws, `${rio.device.id}:OUT1`, `${iem.device.id}:L`)
  if (!r.ok) throw new Error()
  ws = removeDevice(r.ws, rio.device.id)
  expect(ws.devices.map((d) => d.id)).not.toContain(rio.device.id)
  expect(ws.cables).toEqual([])
})

it('disconnect frees input', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const iem = add(ws, 'iem'); ws = iem.ws
  const r = connect(ws, `${rio.device.id}:OUT1`, `${iem.device.id}:L`)
  if (!r.ok) throw new Error()
  ws = disconnect(r.ws, `${iem.device.id}:L`)
  expect(cableInto(ws, `${iem.device.id}:L`)).toBeUndefined()
  expect(connect(ws, `${rio.device.id}:OUT2`, `${iem.device.id}:L`).ok).toBe(true)
})

it('band (multitrack) is not equipment any more', () => {
  expect(() => addDevice(base(), 'band-multitrack')).toThrow()
})

it('new workspace has no audio source', () => {
  expect(base().sources).toEqual([])
})

it('moveDevice reorders tabs and keeps cables', () => {
  let ws = base()
  for (const t of ['cl5', 'iem', 'cl5', 'rio3224d', 'splitter32']) ws = add(ws, t).ws
  const r = connect(ws, 'rio3224d-1:OUT1', 'iem-1:L')
  if (!r.ok) throw new Error()
  ws = moveDevice(r.ws, 'splitter-1', 1)
  expect(ws.devices.map((d) => d.id)).toEqual(['cl5-1', 'splitter-1', 'iem-1', 'cl5-2', 'rio3224d-1'])
  ws = moveDevice(ws, 'cl5-1', 99)
  expect(ws.devices.map((d) => d.id).at(-1)).toBe('cl5-1')
  ws = moveDevice(ws, 'cl5-1', -5)
  expect(ws.devices[0].id).toBe('cl5-1')
  expect(ws.cables).toHaveLength(1)
})

it('normalizeWorkspace turns an old band device into the built-in source', () => {
  const old = {
    ...base(),
    devices: [{ id: 'rio3224d-1', type: 'rio3224d', label: 'Rio' }, { id: 'band-1', type: 'band-multitrack', label: 'Band' }],
    cables: [{ from: 'band-1:OUT1', to: 'rio3224d-1:IN1' }],
  } as unknown as Workspace
  delete (old as Partial<Workspace>).sources
  const ws = normalizeWorkspace(old)
  expect(ws.devices.map((d) => d.id)).toEqual(['rio3224d-1'])
  expect(ws.cables).toHaveLength(26)
  expect(ws.cables[0]).toEqual({ from: 'builtin:CH1', to: 'rio3224d-1:IN1' })
  expect(ws.sources).toEqual(['builtin'])
  expect(normalizeWorkspace(ws)).toBe(ws)
})

it('device state (the CL5 console) is kept per device and goes with the device', () => {
  let ws = base()
  ws = add(ws, 'cl5').ws
  ws = add(ws, 'cl5').ws
  ws = setDeviceState(ws, 'cl5-1', { app: 'cl5-demo-learning', n: 1 })
  ws = setDeviceState(ws, 'cl5-2', { app: 'cl5-demo-learning', n: 2 })
  expect(ws.deviceState).toEqual({ 'cl5-1': { app: 'cl5-demo-learning', n: 1 }, 'cl5-2': { app: 'cl5-demo-learning', n: 2 } })
  ws = removeDevice(ws, 'cl5-1')
  expect(ws.deviceState).toEqual({ 'cl5-2': { app: 'cl5-demo-learning', n: 2 } })
  expect(setDeviceState(ws, 'nope', {}).deviceState).toEqual(ws.deviceState)
})

describe('the site\'s sounds (26 channels) are plugged into the first Rio', () => {
  const ins = (ws: Workspace, rio: string) => ws.cables.filter((c) => c.from.startsWith('builtin:') && c.to.startsWith(`${rio}:`))

  it('is a source device with 26 named outputs, only while chosen', () => {
    expect(allDevices(base()).map((d) => d.id)).toEqual([])
    const ws = toggleSource(base(), 'builtin')
    expect(allDevices(ws)[0]).toEqual({ id: SOURCE_DEVICE_ID, type: 'builtin', label: 'Hazır kayıtlar' })
  })

  it('choosing the source wires CH 1-26 to IN 1-26 of the first Rio; dropping it pulls them out', () => {
    let ws = add(add(add(base(), 'cl5').ws, 'rio3224d2').ws, 'rio3224d').ws
    ws = toggleSource(ws, 'builtin')
    expect(ins(ws, 'rio3224d2-1').map((c) => c.from + '>' + c.to.split(':')[1])).toEqual(Array.from({ length: 26 }, (_, i) => `builtin:CH${i + 1}>IN${i + 1}`))
    expect(ins(ws, 'rio3224d-1')).toEqual([])
    ws = toggleSource(ws, 'builtin')
    expect(ws.cables).toEqual([])
  })

  it('adding the first Rio later wires it; a second Rio does not move the cables', () => {
    let ws = toggleSource(base(), 'builtin')
    expect(ws.cables).toEqual([])
    ws = add(ws, 'rio3224d').ws
    expect(ins(ws, 'rio3224d-1')).toHaveLength(26)
    ws = add(ws, 'rio3224d2').ws
    expect(ins(ws, 'rio3224d2-1')).toHaveLength(0)
  })

  it('a moved channel stays where the user put it', () => {
    let ws = add(toggleSource(base(), 'builtin'), 'rio3224d').ws
    ws = disconnect(ws, 'rio3224d-1:IN1')
    const r = connect(ws, 'builtin:CH1', 'rio3224d-1:IN30')
    if (!r.ok) throw new Error(r.error)
    ws = add(r.ws, 'iem').ws
    expect(cableInto(ws, 'rio3224d-1:IN30')?.from).toBe('builtin:CH1')
    expect(cableInto(ws, 'rio3224d-1:IN1')).toBeUndefined()
    expect(normalizeWorkspace(ws)).toBe(ws)
  })

  it('a retired Rio1608 in an old project is dropped with its cables and state', () => {
    let ws = add(toggleSource(base(), 'builtin'), 'iem').ws
    ws = { ...ws, devices: [...ws.devices, { id: 'rio1608d2-1', type: 'rio1608d2', label: 'Rio1608-D2 1' }],
      cables: [...ws.cables, { from: 'rio1608d2-1:OUT1', to: 'iem-1:L' }], deviceState: { 'rio1608d2-1': { power: true } } }
    const out = normalizeWorkspace(ws)
    expect(out.devices.map((d) => d.type)).not.toContain('rio1608d2')
    expect(out.cables.some((c) => c.from.startsWith('rio1608d2-1'))).toBe(false)
    expect(out.deviceState?.['rio1608d2-1']).toBeUndefined()
  })

  it.each(['rio1608d', 'ri8d', 'ro8d', 'dm7ctl'])('a saved project with a %s (on the site for a few hours) opens without it, the rest stays', (type) => {
    let ws = add(add(add(toggleSource(base(), 'builtin'), 'cl5').ws, 'rio3224d').ws, 'iem').ws
    ws = { ...ws, deviceState: { 'cl5-1': { value: 1 } } }
    const kept = normalizeWorkspace(readStored(JSON.parse(JSON.stringify(ws)))!)
    const saved = { ...ws, devices: [...ws.devices, { id: `${type}-1`, type, label: type }],
      cables: [...ws.cables, { from: `${type}-1:OUT1`, to: 'iem-1:L' }], deviceState: { ...ws.deviceState, [`${type}-1`]: { power: true } } }
    expect(normalizeWorkspace(readStored(JSON.parse(JSON.stringify(saved)))!)).toEqual(kept)
    const file = importWorkspace(exportWorkspace(saved), new Date(ws.createdAt), ws.id)
    expect(file.ok && file.ws.devices.map((d) => d.type)).toEqual(ws.devices.map((d) => d.type))
  })

  it('removing the wired Rio moves the source to the next Rio', () => {
    let ws = add(add(toggleSource(base(), 'builtin'), 'rio3224d').ws, 'rio3224d2').ws
    ws = removeDevice(ws, 'rio3224d-1')
    expect(ins(ws, 'rio3224d2-1')).toHaveLength(26)
  })

  it('normalize drops cables that break the signal rules and wires an unwired source', () => {
    let ws = add(add(base(), 'rio3224d').ws, 'rio3224d2').ws
    ws = { ...ws, sources: ['builtin'], cables: [{ from: 'rio3224d-1:OUT1', to: 'rio3224d2-1:IN1' }] }
    const n = normalizeWorkspace(ws)
    expect(n.cables.some((c) => c.from === 'rio3224d-1:OUT1')).toBe(false)
    expect(ins(n, 'rio3224d-1')).toHaveLength(26)
  })
})

it('Sessiz is a source of its own: it turns the others off, and they turn it off', () => {
  let ws = toggleSource(add(base(), 'rio3224d').ws, 'builtin')
  expect(ws.cables.length).toBeGreaterThan(0)
  ws = toggleSource(ws, 'silent')
  expect(ws.sources).toEqual(['silent'])
  expect(ws.cables).toEqual([])
  ws = toggleSource(ws, 'upload')
  expect(ws.sources).toEqual(['upload'])
  ws = toggleSource(ws, 'silent')
  ws = toggleSource(ws, 'silent')
  expect(ws.sources).toEqual([])
})

it('a workspace opens only with a mixer and a chosen source (Sessiz counts)', () => {
  let ws = base()
  expect(isReady(ws)).toBe(false)
  ws = toggleSource(ws, 'silent')
  expect(isReady(ws)).toBe(false)
  ws = add(ws, 'rio3224d').ws
  expect(isReady(ws)).toBe(false)
  ws = add(ws, 'cl5').ws
  expect(isReady(ws)).toBe(true)
  expect(isReady(toggleSource(ws, 'silent'))).toBe(false)
})

describe('normalizeWorkspace: sınırı aşan cihazlar (elle bozulmuş kayıt)', () => {
  it('sınırın üstündeki cihazları ve kablolarını düşürür', () => {
    const devices = Array.from({ length: 500 }, (_, i) => ({ id: `cl5-${i}`, type: 'cl5', label: 'CL5' }))
    const ws = normalizeWorkspace({ ...base(), devices })
    const max = ws.devices.length
    expect(max).toBeLessThan(500)
    expect(limitFor({ ...ws, devices: ws.devices.slice(0, max - 1) }, 'cl5')).toBeNull()
  })
})

import { addDevice, cableInto, connect, disconnect, emptyWorkspace, limitFor, removeDevice, renameDevice, type Workspace } from './workspace'

function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(r.error)
  return r
}

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-08T00:00:00.000Z' })

it('two mixers allowed, third hits limit', () => {
  let ws = add(base(), 'cl5').ws
  ws = add(ws, 'cl5').ws
  expect(addDevice(ws, 'cl5')).toEqual({ ok: false, error: 'limit', limit: { scope: 'category', max: 2 } })
})

it('each Rio model max 3, all stage boxes max 5', () => {
  let ws = base()
  for (let i = 0; i < 3; i++) ws = add(ws, 'rio3224d').ws
  expect(addDevice(ws, 'rio3224d')).toEqual({ ok: false, error: 'limit', limit: { scope: 'type', max: 3 } })
  ws = add(ws, 'rio3224d3').ws
  ws = add(ws, 'rio1608d2').ws
  expect(addDevice(ws, 'rio1608d')).toEqual({ ok: false, error: 'limit', limit: { scope: 'category', max: 5 } })
})

it('IEMs (with tonmeister) max 15; wedges are not limited yet', () => {
  let ws = base()
  for (let i = 0; i < 14; i++) ws = add(ws, 'iem').ws
  ws = add(ws, 'tonmeister').ws
  expect(addDevice(ws, 'iem')).toMatchObject({ ok: false, error: 'limit' })
  for (let i = 0; i < 20; i++) ws = add(ws, 'wedge').ws
  expect(ws.devices.filter((d) => d.type === 'wedge')).toHaveLength(20)
})

it('limitFor tells the UI why add is disabled', () => {
  let ws = add(base(), 'band-multitrack').ws
  expect(limitFor(ws, 'band-multitrack')).toEqual({ scope: 'type', max: 1 })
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

it('auto-wire to a 16-input Rio wires only 16 channels', () => {
  let ws = add(base(), 'rio1608d').ws
  ws = add(ws, 'band-multitrack').ws
  expect(ws.cables).toHaveLength(16)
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

it('adding band auto-wires to first Rio IN1-26', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  ws = add(ws, 'rio3224d').ws
  const band = add(ws, 'band-multitrack'); ws = band.ws
  expect(ws.cables).toHaveLength(26)
  expect(cableInto(ws, `${rio.device.id}:IN1`)?.from).toBe(`${band.device.id}:OUT1`)
  expect(cableInto(ws, `${rio.device.id}:IN26`)?.from).toBe(`${band.device.id}:OUT26`)
  expect(cableInto(ws, `${rio.device.id}:IN27`)).toBeUndefined()
})

it('adding Rio after band auto-wires', () => {
  let ws = base()
  const band = add(ws, 'band-multitrack'); ws = band.ws
  expect(ws.cables).toHaveLength(0)
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  expect(ws.cables).toHaveLength(26)
  expect(cableInto(ws, `${rio.device.id}:IN5`)?.from).toBe(`${band.device.id}:OUT5`)
  // İkinci Rio band zaten bağlıyken bir şey bağlamaz.
  ws = add(ws, 'rio3224d').ws
  expect(ws.cables).toHaveLength(26)
})

it('auto-wire does not come back when an unrelated device is added', () => {
  let ws = base()
  ws = add(ws, 'band-multitrack').ws
  ws = add(ws, 'rio3224d').ws
  expect(ws.cables).toHaveLength(26)
  ws = { ...ws, cables: [] }
  ws = add(ws, 'wedge').ws
  expect(ws.cables).toHaveLength(0)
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

  it('splitter feeds one source to two inputs', () => {
    let { ws, rio, iem } = rig()
    const sp = addDevice(ws, 'splitter32')
    if (!sp.ok) throw new Error()
    ws = sp.ws
    const id = sp.device.id
    for (const [from, to] of [[`${rio}:OUT1`, `${id}:IN1`], [`${id}:A1`, `${iem}:L`], [`${id}:B1`, `${iem}:R`]]) {
      const r = connect(ws, from, to)
      if (!r.ok) throw new Error(r.error)
      ws = r.ws
    }
    expect(ws.cables).toHaveLength(3)
  })

  it('connect refuses out→out', () => {
    const { ws, rio } = rig()
    expect(connect(ws, `${rio}:OUT1`, `${rio}:OUT2`)).toEqual({ ok: false, error: 'direction' })
    expect(connect(ws, `${rio}:IN1`, `${rio}:IN2`)).toEqual({ ok: false, error: 'direction' })
  })

  it('connect refuses disabled jack', () => {
    const { ws, rio, iem, cl5 } = rig()
    expect(connect(ws, `${rio}:OUT17`, `${iem}:L`)).toEqual({ ok: false, error: 'disabled' })
    expect(connect(ws, `${cl5}:OMNIOUT1`, `${iem}:R`)).toEqual({ ok: false, error: 'disabled' })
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
  ws = add(ws, 'band-multitrack').ws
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

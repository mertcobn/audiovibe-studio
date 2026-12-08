import { setupStatus } from './status'
import { addDevice, connect, emptyWorkspace, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w', kind: 'project', name: 'T', now: '2026-12-08T00:00:00.000Z' })
function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error()
  return r
}
function plug(ws: Workspace, from: string, to: string) {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(r.error)
  return r.ws
}

it('empty workspace is off', () => {
  expect(setupStatus(base())).toEqual({ overall: 'off', lines: [{ led: 'off', text: 'Ekipman boş' }] })
})

it('mixer only: no listener is off', () => {
  const ws = add(base(), 'cl5').ws
  const s = setupStatus(ws)
  expect(s.overall).toBe('off')
  expect(s.lines).toContainEqual({ led: 'off', text: 'Dinleme cihazı yok' })
})

it('IEM without cables warns, half warns with the missing side, both ok', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const iem = add(ws, 'iem'); ws = iem.ws
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', text: 'IEM 1: kablo yok', deviceId: iem.device.id })
  ws = plug(ws, `${rio.device.id}:OUT1`, `${iem.device.id}:L`)
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', text: 'IEM 1: R kablo yok', deviceId: iem.device.id })
  ws = plug(ws, `${rio.device.id}:OUT2`, `${iem.device.id}:R`)
  const s = setupStatus(ws)
  expect(s.lines).toContainEqual({ led: 'ok', text: 'IEM 1 bağlı', deviceId: iem.device.id })
  expect(s.overall).toBe('ok')
})

it('uses the custom device name', () => {
  let ws = base()
  const w = add(ws, 'wedge'); ws = w.ws
  ws = { ...ws, devices: ws.devices.map((d) => ({ ...d, label: 'Vokal monitörü' })) }
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', text: 'Vokal monitörü: kablo yok', deviceId: w.device.id })
})

it('band not wired anywhere warns', () => {
  let ws = base()
  const band = add(ws, 'band-multitrack'); ws = band.ws
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', text: 'Band (multitrack) 1 hiçbir yere bağlı değil', deviceId: band.device.id })
  ws = add(ws, 'rio3224d').ws
  expect(setupStatus(ws).lines.find((l) => l.deviceId === band.device.id)).toBeUndefined()
})

it('overall is the worst line and never error without audio', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const a = add(ws, 'iem'); ws = a.ws
  ws = add(ws, 'iem').ws
  ws = plug(ws, `${rio.device.id}:OUT1`, `${a.device.id}:L`)
  ws = plug(ws, `${rio.device.id}:OUT2`, `${a.device.id}:R`)
  const s = setupStatus(ws)
  expect(s.overall).toBe('warn')
  expect(s.lines.some((l) => l.led === 'error')).toBe(false)
})

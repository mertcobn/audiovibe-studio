import { setupStatus } from './status'
import { setHear } from './listen'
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
  expect(setupStatus(base())).toEqual({ overall: 'off', lines: [{ led: 'off', msg: { key: 'status.empty' } }] })
})

it('IEM without cables warns, half warns with the missing side, both ok', () => {
  let ws = base()
  const rio = add(ws, 'rio3224d'); ws = rio.ws
  const iem = add(ws, 'iem'); ws = iem.ws
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', msg: { key: 'status.noCable', params: { name: 'IEM 1' } }, deviceId: iem.device.id })
  ws = plug(ws, `${rio.device.id}:OUT1`, `${iem.device.id}:L`)
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', msg: { key: 'status.missing', params: { name: 'IEM 1', jacks: 'R' } }, deviceId: iem.device.id })
  ws = plug(ws, `${rio.device.id}:OUT2`, `${iem.device.id}:R`)
  const s = setupStatus(ws)
  expect(s.lines).toContainEqual({ led: 'ok', msg: { key: 'status.connected', params: { name: 'IEM 1' } }, deviceId: iem.device.id })
  expect(s.overall).toBe('ok')
})

it('uses the custom device name', () => {
  let ws = base()
  const w = add(ws, 'wedge'); ws = w.ws
  ws = { ...ws, devices: ws.devices.map((d) => ({ ...d, label: 'Vokal monitörü' })) }
  expect(setupStatus(ws).lines).toContainEqual({ led: 'warn', msg: { key: 'status.noCable', params: { name: 'Vokal monitörü' } }, deviceId: w.device.id })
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

it('a mixer without stage listeners is heard on its PHONES; "no listening device" only when the stage is picked', () => {
  const ws = add(base(), 'cl5').ws
  expect(setupStatus(ws)).toEqual({ overall: 'off', lines: [{ led: 'off', msg: { key: 'status.phones' } }] })
  expect(setupStatus(setHear(ws, 'stage')).lines).toEqual([{ led: 'off', msg: { key: 'status.noListener' } }])
})

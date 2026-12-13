import type { Workspace } from '../../domain/workspace'
import { addDevice, emptyWorkspace } from '../../domain/workspace'
import { deviceLed } from './DeviceTab'

it('a Rio switched off on its panel has its tab LED off', () => {
  let ws: Workspace = { ...emptyWorkspace({ id: 'w', kind: 'project', name: 'w', now: '2026-12-09T00:00:00.000Z' }), sources: ['builtin' as const] }
  for (const t of ['cl5', 'rio3224d2']) {
    const r = addDevice(ws, t)
    if (r.ok) ws = r.ws
  }
  const rio = ws.devices.find((d) => d.type === 'rio3224d2')!
  const on = deviceLed(ws, rio)
  const off = deviceLed({ ...ws, deviceState: { ...ws.deviceState, [rio.id]: { power: false } } }, rio)
  expect(off).toBe('off')
  expect(on).not.toBe('off')
})

it('a CL5 linked to a Rio over Dante (no cable) has its tab LED on', () => {
  let ws: Workspace = { ...emptyWorkspace({ id: 'w', kind: 'project', name: 'w', now: '2026-12-09T00:00:00.000Z' }), sources: ['builtin' as const] }
  for (const t of ['cl5', 'rio3224d2']) {
    const r = addDevice(ws, t)
    if (r.ok) ws = r.ws
  }
  const cl5 = ws.devices.find((d) => d.type === 'cl5')!
  const rio = ws.devices.find((d) => d.type === 'rio3224d2')!
  expect(ws.cables.some((c) => c.from.startsWith(`${cl5.id}:`) || c.to.startsWith(`${cl5.id}:`))).toBe(false)
  expect(deviceLed(ws, cl5)).toBe('ok')
  // Rio kapalıysa Dante bağlantısı da yok
  expect(deviceLed({ ...ws, deviceState: { ...ws.deviceState, [rio.id]: { power: false } } }, cl5)).toBe('off')
})

it('a CL5 with no Rio and no cable has its tab LED off', () => {
  let ws: Workspace = emptyWorkspace({ id: 'w', kind: 'project', name: 'w', now: '2026-12-09T00:00:00.000Z' })
  const r = addDevice(ws, 'cl5')
  if (r.ok) ws = r.ws
  expect(deviceLed(ws, ws.devices[0])).toBe('off')
})

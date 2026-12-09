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

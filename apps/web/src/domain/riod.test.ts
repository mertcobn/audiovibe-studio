// Rio1608-D, Ri8-D, Ro8-D (packages/devices/riod) as stage boxes of a project.
import { expect, it } from 'vitest'
import { listeners, toggleListen, trackFeeds } from './listen'
import { layoutStage } from './stageLayout'
import { setupStatus } from './status'
import { addDevice, connect, emptyWorkspace, toggleSource, type Workspace } from './workspace'

const project = (...types: string[]): Workspace =>
  types.reduce((ws, type) => {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    return r.ws
  }, emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-26T00:00:00.000Z' }))

it('a source fills the 16 inputs of a Rio1608-D, then the next box; a Ro8-D has none to fill', () => {
  const ports = trackFeeds(toggleSource(project('cl5', 'ro8d', 'rio1608d', 'ri8d'), 'builtin'), 'cl5-1').map((f) => f.port)
  expect(ports.slice(0, 2)).toEqual(['Y2.1', 'Y2.2'])
  expect(ports[15]).toBe('Y2.16')
  expect(ports.slice(16)).toEqual(Array.from({ length: 8 }, (_, i) => `Y3.${i + 1}`))
})

it('a speaker on a Ro8-D output is heard as that box\'s jack', () => {
  const r = connect(project('cl5', 'ro8d', 'wedge'), 'ro8d-1:OUT3', 'wedge-1:IN')
  if (!r.ok) throw new Error(r.error)
  expect(listeners(toggleListen(r.ws, 'wedge-1'), 'cl5-1')[0].inputs).toEqual(['Y1.OUT3'])
})

it('only a Ro8-D: a DM7 still has no stage inputs', () => {
  expect(setupStatus(toggleSource(project('dm7', 'ro8d'), 'builtin')).lines.map((l) => l.msg.key)).toContain('status.noRio')
})

it('a Ri8-D has no outputs to plug a speaker into: no jack plate on the stage', () => {
  expect(layoutStage(project('cl5', 'ri8d', 'ro8d')).plates.map((p) => p.deviceId)).toEqual(['ro8d-1', 'cl5-1'])
})

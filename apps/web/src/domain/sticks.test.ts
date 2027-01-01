import { expect, it } from 'vitest'
import { readStored } from './stored'
import { addDevice, emptyWorkspace, removeDevice, stickOf, sticksOf, type Workspace } from './workspace'

const blank = (id: string) => emptyWorkspace({ id, kind: 'project', name: 'A', now: '2027-01-01T00:00:00.000Z' })
const withDevice = (ws: Workspace, type: string) => { const r = addDevice(ws, type); if (!r.ok) throw new Error('limit'); return r.ws }

it.each(['x32', 'dm7', 'pm7'])('%s: a new mixer never opens the USB stick of one taken out, nor of another project', (type) => {
  const ws = withDevice(blank('p1'), type)
  const first = sticksOf(ws)
  expect(first).toHaveLength(1)
  const again = withDevice(removeDevice(ws, ws.devices.find((d) => d.type === type)!.id), type)
  expect(sticksOf(again)).toHaveLength(1)
  expect(sticksOf(again)).not.toEqual(first)
  // kept with the project
  expect(sticksOf(readStored(JSON.parse(JSON.stringify(again)))!)).toEqual(sticksOf(again))
  expect(sticksOf({ ...ws, id: 'p2' })).not.toEqual(first)
  expect(stickOf(ws, 'x').startsWith('p1/')).toBe(true)
})

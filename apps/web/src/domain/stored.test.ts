import { readStored } from './stored'

const base = { id: 'p1', kind: 'project', name: 'P', notes: '', sources: ['silent'], createdAt: '2026-12-09T00:00:00.000Z', updatedAt: '2026-12-09T00:00:00.000Z' }

it('a broken record reads as null', () => {
  for (const bad of [null, 1, 'x', [], {}, { ...base, devices: 'abc', cables: [] }, { ...base, cables: [] }, { ...base, id: 3, devices: [], cables: [] }]) expect(readStored(bad)).toBeNull()
})

it('an unknown device type is skipped with its cables; the rest opens', () => {
  const ws = readStored({ ...base, devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }, { id: 'zz-1', type: 'zz' }, null], cables: [{ from: 'cl5-1:OMNIOUT1', to: 'zz-1:IN' }] })!
  expect(ws.devices.map((d) => d.id)).toEqual(['cl5-1'])
  expect(ws.cables).toEqual([])
})

it('cables to missing devices or jacks, and a second cable into one input, are dropped', () => {
  const ws = readStored({
    ...base,
    devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }, { id: 'wedge-1', type: 'wedge', label: 'Wedge 1' }],
    cables: [{ from: 'ghost-1:OUT1', to: 'wedge-1:IN' }, { from: 'cl5-1:NOPE99', to: 'wedge-1:IN' }, { from: 'cl5-1:OMNIOUT1', to: 'ghost-2:IN' }, null, { from: 'cl5-1:OMNIOUT1', to: 'wedge-1:IN' }, { from: 'cl5-1:OMNIOUT2', to: 'wedge-1:IN' }],
  })!
  expect(ws.cables).toEqual([{ from: 'cl5-1:OMNIOUT1', to: 'wedge-1:IN' }])
})

it('the stage is read back; a broken one is dropped', () => {
  const devices = [{ id: 'wedge-1', type: 'wedge', label: 'Wedge 1' }]
  const stage = { pa: 'point', subs: { kind: 'endfire', boxes: 3 }, order: ['wedge-1'], at: 'wedge-1' }
  expect(readStored({ ...base, devices, cables: [], stage })?.stage).toEqual(stage)
  expect(readStored({ ...base, devices, cables: [], stage: { pa: 1 } })?.stage).toBeUndefined()
})

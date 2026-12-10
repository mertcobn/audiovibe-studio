import { emptyWorkspace, type Workspace } from './workspace'
import { networkRios, rioUnit, withUnits } from './units'

const ws = (devices: [string, string][], deviceState: Record<string, unknown> = {}): Workspace => ({
  ...emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-08T00:00:00.000Z' }),
  devices: devices.map(([id, type]) => ({ id, type, label: id })),
  deviceState,
})

describe('Rio UNIT IDs', () => {
  it('reads the Rio3224-D at unitId and the D2 / D3 at setup.unitId', () => {
    const w = ws([['a', 'rio3224d'], ['b', 'rio3224d2'], ['c', 'rio3224d3']], { a: { unitId: 4 }, b: { setup: { unitId: 5 } }, c: { setup: { unitId: 6 } } })
    expect(w.devices.map((d) => rioUnit(w, d))).toEqual([4, 5, 6])
  })

  it('a missing or out of range UNIT ID reads as 1', () => {
    const w = ws([['a', 'rio3224d'], ['b', 'rio3224d2'], ['c', 'rio3224d3']], { a: { unitId: 0 }, b: { setup: { unitId: 200 } } })
    expect(w.devices.map((d) => rioUnit(w, d))).toEqual([1, 1, 1])
  })

  it('gives clashing Rios the first free UNIT ID, each in its own place, keeping the rest', () => {
    const w = withUnits(ws([['a', 'rio3224d2'], ['b', 'rio3224d'], ['c', 'rio3224d3']], { a: { setup: { unitId: 1, fanSpeed: 1 } }, c: { power: false } }))
    expect(w.deviceState).toEqual({ a: { setup: { unitId: 1, fanSpeed: 1 } }, b: { unitId: 2 }, c: { power: false, setup: { unitId: 3 } } })
  })

  it('returns the same workspace when nothing changes', () => {
    const w = ws([['a', 'rio3224d'], ['b', 'rio3224d2']], { a: { unitId: 1 }, b: { setup: { unitId: 2 } } })
    expect(withUnits(w)).toBe(w)
  })

  it('keeps a clashing Rio off the network', () => {
    const w = ws([['a', 'rio3224d'], ['b', 'rio3224d3']], { a: { unitId: 3 }, b: { setup: { unitId: 3 } } })
    expect(networkRios(w, () => true).map((r) => r.device.id)).toEqual(['a'])
  })
})

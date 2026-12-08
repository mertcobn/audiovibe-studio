import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createFactoryDante } from './dante'
import { freeUnitId, createDanteSetup, dantePatchChanged, dantePatchEditable, deviceAt, haCandidates, isVirtual, mountDevice, unitLabel } from './danteSetup'

describe('DANTE SETUP (RM p226-234)', () => {
  it('factory: #1, Rio mounted on slot 1, online, on REMOTE HA #1', () => {
    const s = createDanteSetup()
    const d = createFactoryDante()
    expect(s.consoleId).toBe(1)
    expect(deviceAt(d, 0)?.model).toBe('Rio3224-D')
    expect(isVirtual(s, deviceAt(d, 0)!)).toBe(false)
    expect(s.remoteHa[0]).toEqual({ device: 1, withRecall: true })
  })
  it('DANTE CONTROLLER or CONSOLE ID OFF locks the Dante patch', () => {
    const s = createDanteSetup()
    expect(dantePatchEditable(s)).toBe(true)
    s.patchBy = 'DANTE CONTROLLER'
    expect(dantePatchEditable(s)).toBe(false)
    s.patchBy = 'THIS CONSOLE'
    s.consoleId = 'OFF'
    expect(dantePatchEditable(s)).toBe(false)
    expect(isVirtual(s, deviceAt(createFactoryDante(), 0)!)).toBe(true)
  })
  it('mounting a device makes head amps; it is VIRTUAL; mounting is not a patch change', () => {
    const d0 = createFactoryDante()
    const d1 = produce(d0, (d) => void mountDevice(d, 4, { id: 5, model: 'Rio1608-D', inputs: 16, outputs: 8 }))
    expect(deviceAt(d1, 4)?.model).toBe('Rio1608-D')
    expect(d1.ha[5].length).toBe(16)
    expect(isVirtual(createDanteSetup(), deviceAt(d1, 4)!)).toBe(true)
    expect(dantePatchChanged(d0, d1)).toBe(false)
    expect(haCandidates(d1).map((x) => x.id)).toEqual([1, 5])
  })
  it('the same device moves to the new slot; unmount clears the slot', () => {
    const d = createFactoryDante()
    mountDevice(d, 3, { id: 1, model: 'Rio3224-D', inputs: 32, outputs: 24 })
    expect(deviceAt(d, 0)).toBeUndefined()
    expect(deviceAt(d, 3)?.id).toBe(1)
    mountDevice(d, 3, null)
    expect(d.devices.length).toBe(0)
  })
  it('unit labels are hexadecimal', () => {
    expect(unitLabel(1)).toBe('Y001')
    expect(unitLabel(0x1c)).toBe('Y01C')
  })
})

describe('UNIT IDs', () => {
  it('a UNIT ID used by another model is refused; the free ID is offered', () => {
    const d = createFactoryDante()
    expect(freeUnitId(d)).toBe(2)
    expect(mountDevice(d, 5, { id: 1, model: 'Ri8-D', inputs: 8, outputs: 0 })).toBe(false)
    expect(deviceAt(d, 5)).toBeUndefined()
    expect(mountDevice(d, 5, { id: 2, model: 'Ri8-D', inputs: 8, outputs: 0 })).toBe(true)
  })
})

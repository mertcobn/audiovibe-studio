import { afterEach, describe, expect, it } from 'vitest'
import { createInitialConsole } from './console'
import { danteSourceLabel } from './dante'
import { clashOf, consoleDeviceId, isVirtual, mountDevice, onlineDevices, setOnlineDevices, setPeerConsole, unitLabel } from './danteSetup'

afterEach(() => {
  setPeerConsole(null)
  setOnlineDevices([{ id: 1, model: 'Rio3224-D' }])
})

describe('UNIT ID clashes on the network (RM p154)', () => {
  it('two models with one ID: CONFLICT; the first one stays the online device', () => {
    setOnlineDevices([{ id: 1, model: 'Rio3224-D' }, { id: 1, model: 'Rio3224-D2' }])
    expect(onlineDevices().map((d) => d.model)).toEqual(['Rio3224-D'])
    expect(clashOf(1)).toBe('CONFLICT')
  })
  it('two units of one model with one ID: DUPLICATE; other IDs: none', () => {
    setOnlineDevices([{ id: 2, model: 'Rio3224-D' }, { id: 1, model: 'Rio3224-D2' }, { id: 2, model: 'Rio3224-D' }])
    expect(clashOf(2)).toBe('DUPLICATE')
    expect(clashOf(1)).toBeNull()
  })
})

describe('the other CL5 on the network (RM p155: "CL#X")', () => {
  it('is in the DEVICE LIST, and VIRTUAL when it goes', () => {
    const c = createInitialConsole()
    setPeerConsole(2)
    const peer = onlineDevices().find((d) => d.model === 'CL5')!
    expect(peer).toMatchObject({ id: consoleDeviceId(2), inputs: 64, outputs: 64 })
    expect(unitLabel(peer.id)).toBe('CL#2')
    expect(danteSourceLabel({ device: peer.id, ch: 40 })).toBe('CL#2-040')
    mountDevice(c.dante, 1, { id: peer.id, model: 'CL5', inputs: 64, outputs: 64 })
    const dev = c.dante.devices.find((d) => d.model === 'CL5')!
    expect(isVirtual(c.system.danteSetup, dev)).toBe(false)
    setPeerConsole(null)
    expect(isVirtual(c.system.danteSetup, dev)).toBe(true)
  })
})

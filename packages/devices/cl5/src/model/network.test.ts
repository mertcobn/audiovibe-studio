import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { isVirtual, mountOnline, onlineDevice, onlineLabel } from './danteSetup'
import { channelInputRow } from './lrMono'
import { applyLineCheck, LINE_CHECK } from './lineCheck'
import { HA_DEFAULT_GAIN } from './headamp'
import { deviceOutputFeeds } from './outputPorts'
import { makeBasis, omniInKey, portKey } from './sourceBasis'

/** The console as the site opens it (factory + line check). */
const opened = produce(createInitialConsole(), (x) => void applyLineCheck(x))

const two = [onlineDevice(1, 'Rio3224-D2'), onlineDevice(2, 'Rio3224-D3')]

describe('the project\'s Rios on the console\'s Dante network', () => {
  it('keeps the factory label of Y001 Rio3224-D', () => {
    expect(onlineLabel(1, 'Rio3224-D')).toBe('Y001-Yamaha-Rio3224-D-0606f0')
    expect(onlineLabel(2, 'Rio3224-D3')).toMatch(/^Y002-Yamaha-Rio3224-D3-[0-9a-f]{6}$/)
  })

  it('mounts every online Rio: the factory Y001 takes the online model, the others a free slot and a REMOTE HA slot', () => {
    const c = produce(createInitialConsole(), (x) => {
      x.dante.ha[1][4].gain = 33
      x.dante.outputPatch[1][0] = 5
      expect(mountOnline(x.dante, x.system.danteSetup, two)).toBe(true)
    })
    expect(c.dante.devices.map((d) => [d.id, d.model, d.slot])).toEqual([[1, 'Rio3224-D2', 0], [2, 'Rio3224-D3', 1]])
    // Y001 keeps its patch and head amps
    expect(c.dante.ha[1][4].gain).toBe(33)
    expect(c.dante.outputPatch[1][0]).toBe(5)
    expect(c.dante.ha[2]).toHaveLength(32)
    expect(c.system.danteSetup.remoteHa.slice(0, 2)).toEqual([{ device: 1, withRecall: true }, { device: 2, withRecall: true }])
    // nothing more to do the second time
    expect(produce(c, (x) => void expect(mountOnline(x.dante, x.system.danteSetup, two)).toBe(false))).toBe(c)
  })

  it('a Rio that joins the network takes the line check gains (the same tracks reach it through a splitter B side)', () => {
    const c = produce(opened, (x) => void mountOnline(x.dante, x.system.danteSetup, two))
    LINE_CHECK.forEach((l, i) => expect(c.dante.ha[2][i].gain).toBe(l.gain))
    expect(c.dante.ha[2][26].gain).toBe(HA_DEFAULT_GAIN)
    expect(c.dante.ha[2].every((h) => !h.phantom && !h.hpf)).toBe(true)
  })

  it('an older save whose second Rio still has untouched factory head amps gets the line check; a set one is kept', () => {
    const old = produce(opened, (x) => {
      mountOnline(x.dante, x.system.danteSetup, two)
      for (const h of x.dante.ha[2]) h.gain = HA_DEFAULT_GAIN
    })
    const fixed = produce(old, (x) => void expect(mountOnline(x.dante, x.system.danteSetup, two)).toBe(true))
    expect(fixed.dante.ha[2][0].gain).toBe(LINE_CHECK[0].gain)
    const set = produce(old, (x) => void (x.dante.ha[2][3].gain = 40))
    expect(produce(set, (x) => void expect(mountOnline(x.dante, x.system.danteSetup, two)).toBe(false))).toBe(set)
  })

  it('a mounted Rio that left the network is VIRTUAL', () => {
    const c = produce(createInitialConsole(), (x) => void mountOnline(x.dante, x.system.danteSetup, two))
    expect(isVirtual(c.system.danteSetup, c.dante.devices[1])).toBe(true) // the module's network still holds the factory Rio
  })

  it('a channel patched to the second Rio reads its column of the basis; the output patch of each Rio is its own', () => {
    const c = produce(createInitialConsole(), (x) => {
      mountOnline(x.dante, x.system.danteSetup, two)
      x.dante.inputPatch[33 - 1] = { device: 2, ch: 3 } // DANTE33 ← Y002-003
      x.patch.input.CH33 = 'DANTE33'
      x.dante.outputPatch[2][0] = 1 // Y002 OUTPUT 1 ← DANTE OUT 1
    })
    const ports = [...Array.from({ length: 32 }, (_, i) => portKey(1, i + 1)), ...Array.from({ length: 32 }, (_, i) => portKey(2, i + 1))]
    const basis = makeBasis(ports)
    const row = channelInputRow(c, 'CH33', basis, 64)!
    expect(row[32 + 2]).toBe(1)
    expect(row.filter((g) => g !== 0)).toHaveLength(1)
    // CH1 still hears Y001 input 1
    expect(channelInputRow(c, 'CH1', basis, 64)![0]).toBe(1)
    // a Rio not in the basis is not heard
    expect(channelInputRow(c, 'CH33', makeBasis(ports.slice(0, 32)), 32)).toBeNull()
    expect(deviceOutputFeeds(c, 2, basis, 64)).toHaveLength(24)
  })

  it('a channel patched to OMNI IN n reads the OMNI column of the basis (OM p16, the rear OMNI IN jacks)', () => {
    const c = produce(createInitialConsole(), (x) => void (x.patch.input.CH30 = 'OMNI3'))
    const basis = makeBasis([portKey(1, 1), omniInKey(1), omniInKey(3)])
    const row = channelInputRow(c, 'CH30', basis, 3)!
    expect(row.slice(0, 3)).toEqual([0, 0, 1])
    expect(row.filter((g) => g !== 0)).toHaveLength(1)
    // on its own (one device, no basis) the OMNI jacks carry nothing
    expect(channelInputRow(c, 'CH30', 1, 32)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { channelPorts, startupState } from '@audiovibe/pm7/host'
import { addDevice, addUploads, cableInto, connect, disconnect, emptyWorkspace, normalizeWorkspace, removeDevice, setDeviceState, toggleSource, type Workspace } from './workspace'
import { trackFeeds } from './listen'
import { readStored } from './stored'
import { exportWorkspace, importWorkspace } from './fileFormat'

// Mert, 30 Aralık 2026: "PM7 eklendiyse ve RPio622 eklendiyse, PM7'ye ses default olarak RPio622'den gelsin."
const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-30T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}
const site = (ws: Workspace) => toggleSource(ws, 'builtin')
const plug = (ws: Workspace, from: string, to: string) => {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(r.error)
  return r.ws
}
/** How many of the source's tracks reach the mixer through its Rios (Y), its RPio622s (M) or its own jacks. */
const heard = (ws: Workspace, mixer: string, port: string) => new Set(trackFeeds(ws, mixer).filter((f) => f.port.startsWith(port)).map((f) => f.track)).size
const pm7 = (ws: Workspace) => ({ M: heard(ws, 'pm7-1', 'M'), Y: heard(ws, 'pm7-1', 'Y') })
type Saved = { patch: { inputs: string[] } }
const inputs = (ws: Workspace, id = 'pm7-1') => (ws.deviceState![id] as Saved).patch.inputs
/** A project as it was saved before this rule: the source in the Rio, an RPio622 with nothing in it. */
const old = (...types: string[]): Workspace => {
  const { rackSource: _, ...ws } = add(base(), ...types)
  const cables = site(add(base(), 'pm7', 'rio3224d3')).cables
  return { ...ws, sources: ['builtin'], devices: ws.devices.filter((d) => d.type !== 'splitter32'), cables }
}

describe('a PM7 with an RPio622 takes the source from it', () => {
  it.each([
    [['pm7', 'rpio622']], [['rpio622', 'pm7']], [['pm7', 'rio3224d3', 'rpio622']], [['rio3224d3', 'rpio622', 'pm7']], [['rio3224d3', 'pm7', 'rpio622']], [['rpio622', 'rio3224d3', 'pm7']], [['pm7', 'rpio622', 'rio3224d3']],
  ])('every order, the source before or after: %s', (types) => {
    for (const ws of [add(site(base()), ...types), site(add(base(), ...types))]) {
      expect(pm7(ws)).toEqual({ M: 26, Y: 0 })
      expect(cableInto(ws, 'rpio622-1:IN5')?.from).toBe('builtin:CH5')
      expect(ws.devices).toHaveLength(types.length)
    }
  })

  it('uploads and the DAW too, over the 64 inputs of the RPio622 into the Rio', () => {
    let ws = toggleSource(add(base(), 'pm7', 'rio3224d3'), 'upload')
    ws = addUploads(ws, Array.from({ length: 30 }, (_, k) => ({ id: `u${k}`, name: `T${k}`, seconds: 1, sounding: 1 })) as never)
    ws = add(ws, 'rpio622')
    expect(pm7(ws)).toEqual({ M: 30, Y: 0 })
    ws = addUploads(ws, Array.from({ length: 40 }, (_, k) => ({ id: `v${k}`, name: `V${k}`, seconds: 1, sounding: 1 })) as never)
    expect(pm7(ws)).toEqual({ M: 64, Y: 6 })
    expect(pm7(toggleSource(add(base(), 'pm7', 'rio3224d3', 'rpio622'), 'daw'))).toEqual({ M: 64, Y: 32 })
  })

  it('without an RPio622 it comes as before, and goes back to the Rio when the RPio622 is taken out', () => {
    const rio = site(add(base(), 'pm7', 'rio3224d3'))
    expect(pm7(rio)).toEqual({ M: 0, Y: 26 })
    const back = removeDevice(add(rio, 'rpio622'), 'rpio622-1')
    expect(new Set(back.cables.map((c) => `${c.from}>${c.to}`))).toEqual(new Set(rio.cables.map((c) => `${c.from}>${c.to}`)))
  })

  it('the PM7 taken out: the source goes back to the Rio, so the next mixer hears it', () => {
    const ws = add(removeDevice(site(add(base(), 'pm7', 'rio3224d3', 'rpio622')), 'pm7-1'), 'cl5')
    expect(heard(ws, 'cl5-1', 'Y')).toBe(26)
  })

  it('an RPio622 that is switched off does not take the source away from the Rio', () => {
    let ws = add(site(base()), 'rio3224d3', 'rpio622')
    ws = setDeviceState(ws, 'rpio622-1', { ...(ws.deviceState!['rpio622-1'] as object), power: false })
    expect(pm7(add(ws, 'pm7'))).toEqual({ M: 0, Y: 26 })
  })
})

describe('next to other mixers', () => {
  it.each([['cl5'], ['dm7']])('a %s keeps the Rio, the PM7 has the RPio622: a splitter shares the source', (other) => {
    for (const types of [['pm7', other, 'rio3224d3', 'rpio622'], [other, 'rpio622', 'pm7', 'rio3224d3'], ['rio3224d3', other, 'rpio622', 'pm7'], ['pm7', 'rpio622', 'rio3224d3', other]]) {
      for (const ws of [add(site(base()), ...types), site(add(base(), ...types))]) {
        expect([types, heard(ws, `${other}-1`, 'Y'), heard(ws, 'pm7-1', 'M')]).toEqual([types, 26, 26])
        expect(ws.devices.filter((d) => d.type === 'splitter32')).toHaveLength(1)
      }
    }
  })

  it('an X32 keeps its splitter, whose other side goes to the RPio622, and back', () => {
    for (const ws of [add(site(base()), 'pm7', 'x32', 'rio3224d3', 'rpio622'), site(add(base(), 'rpio622', 'x32', 'rio3224d3', 'pm7'))]) {
      expect(pm7(ws)).toEqual({ M: 26, Y: 0 })
      expect(heard(ws, 'x32-1', 'x32-1:')).toBe(26)
      const back = removeDevice(ws, 'rpio622-1')
      expect(pm7(back)).toEqual({ M: 0, Y: 26 })
      expect(heard(back, 'x32-1', 'x32-1:')).toBe(26)
    }
  })

  it('a PM7, a CL5 and an X32: all three hear it', () => {
    for (const ws of [add(site(base()), 'pm7', 'cl5', 'x32', 'rio3224d3', 'rpio622'), site(add(base(), 'x32', 'rpio622', 'pm7', 'rio3224d3', 'cl5'))])
      expect([heard(ws, 'pm7-1', 'M'), heard(ws, 'cl5-1', 'Y'), heard(ws, 'x32-1', 'x32-1:')]).toEqual([26, 26, 26])
  })

  it('inputs swapped by hand stay swapped behind the new splitter', () => {
    let ws = site(add(base(), 'pm7', 'cl5', 'rio3224d3'))
    ws = disconnect(disconnect(ws, 'rio3224d3-1:IN3'), 'rio3224d3-1:IN5')
    ws = add(plug(plug(ws, 'builtin:CH3', 'rio3224d3-1:IN5'), 'builtin:CH5', 'rio3224d3-1:IN3'), 'rpio622')
    expect(trackFeeds(ws, 'pm7-1').filter((f) => f.track === 2).map((f) => f.port).sort()).toEqual(['M1.5', 'Y1.5'])
  })

  it('channels past the 32 of the splitter keep their Rio', () => {
    const two = toggleSource(add(base(), 'pm7', 'cl5', 'rio3224d3', 'rio3224d3'), 'daw')
    expect(heard(two, 'cl5-1', 'Y')).toBe(64)
    for (const ws of [add(two, 'rpio622'), toggleSource(add(base(), 'pm7', 'cl5', 'rio3224d3', 'rio3224d3', 'rpio622'), 'daw')]) {
      expect(heard(ws, 'cl5-1', 'Y')).toBe(64)
      expect(heard(ws, 'pm7-1', 'M')).toBeGreaterThan(31)
    }
  })
})

describe('cables moved by hand stay', () => {
  it('one input moved: it stays there, the others go to the RPio622', () => {
    let ws = site(add(base(), 'pm7', 'rio3224d3'))
    ws = add(plug(disconnect(ws, 'rio3224d3-1:IN5'), 'builtin:CH5', 'rio3224d3-1:IN30'), 'rpio622')
    expect(cableInto(ws, 'rio3224d3-1:IN30')?.from).toBe('builtin:CH5')
    expect(pm7(ws)).toEqual({ M: 25, Y: 1 })
  })

  it('an RPio622 taken out gives everything in it back, also what was plugged in by hand', () => {
    let ws = site(add(base(), 'pm7', 'rio3224d3', 'rpio622'))
    ws = plug(disconnect(ws, 'rpio622-1:IN5'), 'builtin:CH5', 'rpio622-1:IN60')
    ws = plug(disconnect(ws, 'rpio622-1:IN7'), 'builtin:CH7', 'rio3224d3-1:IN30')
    expect(pm7(removeDevice(ws, 'rpio622-1'))).toEqual({ M: 0, Y: 26 })
  })

  it('put back into the Rio by hand, they are not moved again: not by another device, not by reopening', () => {
    let ws = site(add(base(), 'pm7', 'rio3224d3', 'rpio622'))
    ws = { ...ws, cables: ws.cables.map((c) => ({ ...c, to: c.to.replace('rpio622-1', 'rio3224d3-1') })) }
    expect(pm7(add(ws, 'pa'))).toEqual({ M: 0, Y: 26 })
    expect(normalizeWorkspace(ws)).toBe(ws)
    const reread = readStored(JSON.parse(JSON.stringify(ws)))!
    expect(pm7(normalizeWorkspace(reread))).toEqual({ M: 0, Y: 26 })
    const file = importWorkspace(exportWorkspace(ws), new Date())
    if (!file.ok) throw new Error('import')
    expect(pm7(file.ws)).toEqual({ M: 0, Y: 26 })
  })
})

describe('a project saved before', () => {
  it('opens with the source in the RPio622, once', () => {
    const ws = normalizeWorkspace(old('pm7', 'rio3224d3', 'rpio622'))
    expect(pm7(ws)).toEqual({ M: 26, Y: 0 })
    expect(normalizeWorkspace(ws)).toBe(ws)
  })

  it('its edited PM7 patch follows channel by channel, the rest of it stays', () => {
    const console_ = startupState('lineCheck')
    console_.patch.inputs[0] = 'DANTE 7'
    console_.patch.inputs[1] = 'OMNI 2'
    console_.channels[4].name = 'Bas'
    const ws = normalizeWorkspace(setDeviceState(old('pm7', 'rio3224d3', 'rpio622'), 'pm7-1', console_))
    expect(inputs(ws).slice(0, 4)).toEqual(['RPIO 7', 'OMNI 2', 'RPIO 3', 'RPIO 4'])
    expect((ws.deviceState!['pm7-1'] as typeof console_).channels[4].name).toBe('Bas')
    expect((ws.deviceState!['pm7-1'] as typeof console_).patch.dante).toEqual(console_.patch.dante)
  })

  it('one channel put in the RPio622 by hand and patched there (Mert\'s project): it stays, the others join it, every channel plays what it played', () => {
    const console_ = startupState('lineCheck')
    console_.patch.inputs[24] = 'RPIO 1'
    let ws = setDeviceState(old('pm7', 'rio3224d3', 'rpio622'), 'pm7-1', console_)
    ws = plug(disconnect(ws, 'rio3224d3-1:IN25'), 'builtin:CH25', 'rpio622-1:IN1')
    const open = normalizeWorkspace(ws)
    expect(cableInto(open, 'rpio622-1:IN1')?.from).toBe('builtin:CH25')
    expect(pm7(open)).toEqual({ M: 26, Y: 0 })
    const played = channelPorts('pm7-1', [], inputs(open), [1])
    expect(trackFeeds(open, 'pm7-1').every((f) => played[f.track] === f.port)).toBe(true)
  })

  it('the source picked again: every channel still plays its own', () => {
    let ws = setDeviceState(site(add(base(), 'pm7', 'rio3224d3', 'rpio622')), 'pm7-1', startupState('lineCheck', 1))
    ws = { ...ws, cables: ws.cables.map((c) => ({ ...c, to: c.to.replace('rpio622-1', 'rio3224d3-1') })) }
    ws = setDeviceState(ws, 'pm7-1', startupState('lineCheck'))
    ws = toggleSource(ws, 'daw')
    expect(pm7(ws).M).toBe(64)
    expect(inputs(ws).slice(0, 26)).toEqual(startupState('lineCheck', 1).patch.inputs.slice(0, 26))
  })

  it('with a CL5 a splitter gives the source to both boxes', () => {
    const ws = normalizeWorkspace(old('pm7', 'cl5', 'rio3224d3', 'rpio622'))
    expect([heard(ws, 'pm7-1', 'M'), heard(ws, 'cl5-1', 'Y')]).toEqual([26, 26])
  })
})

describe('the saved PM7 follows the source', () => {
  const edited = () => setDeviceState(site(add(base(), 'pm7', 'rio3224d3')), 'pm7-1', startupState('lineCheck'))
  it('to the RPio622 and back', () => {
    const there = add(edited(), 'rpio622')
    expect(inputs(there)[4]).toBe('RPIO 5')
    expect(inputs(removeDevice(there, 'rpio622-1'))).toEqual(startupState('lineCheck').patch.inputs)
  })
  it('with a CL5 beside it, whose Rio keeps the source', () => {
    expect(inputs(add(add(edited(), 'cl5'), 'rpio622'))[4]).toBe('RPIO 5')
  })
  it('an uploaded sound keeps the gain the user set: its starting gain is not given again', () => {
    let ws = toggleSource(add(base(), 'pm7', 'rio3224d3'), 'upload')
    ws = addUploads(ws, [{ id: 'a', name: 'A', seconds: 1, sounding: 1, peak: -10, gainAt: ['Y1.1'] }])
    expect(add(ws, 'rpio622').uploads![0].gainAt).toEqual(['Y1.1', 'M1.1'])
  })
})

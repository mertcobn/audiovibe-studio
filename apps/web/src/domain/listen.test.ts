import { addDevice, connect, disconnect, emptyWorkspace, removeDevice, toggleSource, type Workspace } from './workspace'
import { followMixer, isHeard, listenerPlace, listeners, listenOf, mixerHearing, mixerRio, mixerRole, parseListen, phonesMixer, phonesRio, setHear, setPhones, setSide, toggleListen, trackFeeds } from './listen'
import { rioUnit } from './units'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-08T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}
function plug(ws: Workspace, from: string, to: string) {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(`${from} → ${to}: ${r.error}`)
  return r.ws
}

const tracksAt = (ws: Workspace, port: string) => trackFeeds(ws).filter((f) => f.port === port).map((f) => f.track + 1)

describe('what the mixer hears', () => {
  it('every Rio is the mixer\'s, each with its own UNIT ID; the 26 tracks play into the first one\'s IN 1-26', () => {
    const ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'rio3224d', 'rio3224d3'), 'builtin')
    expect(mixerRio(ws)?.id).toBe('rio3224d2-1')
    expect(ws.devices.filter((d) => d.type.startsWith('rio')).map((d) => rioUnit(ws, d))).toEqual([1, 2, 3])
    expect(trackFeeds(ws)).toEqual(Array.from({ length: 26 }, (_, i) => ({ track: i, port: `Y1.${i + 1}` })))
  })

  it('a moved channel plays into its new input, also on another Rio; an unplugged one is silent', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'rio3224d3'), 'builtin')
    ws = disconnect(ws, 'rio3224d2-1:IN1')
    ws = plug(ws, 'builtin:CH1', 'rio3224d2-1:IN30')
    ws = disconnect(ws, 'rio3224d2-1:IN2')
    ws = disconnect(ws, 'rio3224d2-1:IN3')
    ws = plug(ws, 'builtin:CH3', 'rio3224d3-1:IN7')
    expect(tracksAt(ws, 'Y1.30')).toEqual([1])
    expect(trackFeeds(ws).some((f) => f.track === 1)).toBe(false)
    expect(tracksAt(ws, 'Y2.7')).toEqual([3])
  })

  it('through a splitter: source → splitter IN k → A k / B k → both Rios', () => {
    let ws = add(base(), 'cl5', 'splitter32', 'rio3224d2', 'rio3224d2')
    ws = toggleSource(ws, 'builtin')
    ws = disconnect(disconnect(ws, 'rio3224d2-1:IN1'), 'rio3224d2-1:IN2')
    ws = plug(plug(ws, 'builtin:CH1', 'splitter-1:IN1'), 'builtin:CH2', 'splitter-1:IN2')
    ws = plug(ws, 'splitter-1:A1', 'rio3224d2-1:IN1')
    ws = plug(ws, 'splitter-1:B1', 'rio3224d2-2:IN5')
    ws = plug(ws, 'splitter-1:B2', 'rio3224d2-2:IN2')
    expect(tracksAt(ws, 'Y1.1')).toEqual([1])
    expect(tracksAt(ws, 'Y2.5')).toEqual([1])
    expect(tracksAt(ws, 'Y2.2')).toEqual([2])
  })

  it('a switched-off Rio, or one whose UNIT ID another Rio has, passes nothing', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'rio3224d3'), 'builtin')
    ws = disconnect(ws, 'rio3224d2-1:IN1')
    ws = plug(ws, 'builtin:CH1', 'rio3224d3-1:IN1')
    expect(tracksAt(ws, 'Y2.1')).toEqual([1])
    const off = { ...ws, deviceState: { ...ws.deviceState, 'rio3224d3-1': { ...(ws.deviceState?.['rio3224d3-1'] as object), power: false } } }
    expect(tracksAt(off, 'Y2.1')).toEqual([])
    const clash = { ...ws, deviceState: { ...ws.deviceState, 'rio3224d3-1': { setup: { unitId: 1 } } } }
    expect(tracksAt(clash, 'Y1.1')).toEqual([])
    expect(trackFeeds(clash).some((f) => f.port.startsWith('Y2.'))).toBe(false)
  })

  it('the mixer that plays hears its own OMNI IN jacks, directly or through a splitter (OM p16)', () => {
    let ws = toggleSource(add(base(), 'cl5', 'cl5', 'splitter32', 'rio3224d2'), 'builtin')
    ws = disconnect(disconnect(ws, 'rio3224d2-1:IN1'), 'rio3224d2-1:IN2')
    ws = plug(ws, 'builtin:CH1', 'cl5-1:OMNIIN3')
    ws = plug(ws, 'builtin:CH2', 'splitter-1:IN2')
    ws = plug(ws, 'splitter-1:A2', 'cl5-1:OMNIIN8')
    ws = plug(ws, 'splitter-1:B2', 'cl5-2:OMNIIN1')
    const at = (mixer: string | undefined, port: string) => trackFeeds(ws, mixer).filter((f) => f.port === port).map((f) => f.track + 1)
    expect(at('cl5-1', 'OMNI3')).toEqual([1])
    expect(at('cl5-1', 'OMNI8')).toEqual([2])
    // the other mixer's jacks are not this one's
    expect(at('cl5-1', 'OMNI1')).toEqual([])
    expect(at('cl5-2', 'OMNI1')).toEqual([2])
    expect(at(undefined, 'OMNI3')).toEqual([])
  })

  it('without the site\'s sounds, or without a Rio, nothing plays', () => {
    expect(trackFeeds(add(base(), 'cl5', 'rio3224d2'))).toEqual([])
    expect(trackFeeds(toggleSource(add(base(), 'cl5'), 'builtin'))).toEqual([])
  })
})

describe('listening to the stage', () => {
  it('opens on PHONES with the PA and the subs listened to', () => {
    const ws = add(base(), 'pa', 'sub', 'wedge', 'iem')
    expect(listenOf(ws)).toEqual({ hear: 'phones', on: ['pa-1', 'sub-1'], side: {} })
  })

  it('places: odd PA/sub/side fill left, even right; wedge centre; IEM stereo; side overrides', () => {
    const ws = add(base(), 'pa', 'pa', 'sub', 'sidefill', 'wedge', 'iem', 'tonmeister')
    expect(['pa-1', 'pa-2', 'sub-1', 'sidefill-1', 'wedge-1', 'iem-1', 'tonmeister-1'].map((id) => listenerPlace(ws, id))).toEqual(['L', 'R', 'L', 'L', 'C', 'ST', 'ST'])
    expect(listenerPlace(setSide(ws, 'pa-2', 'C'), 'pa-2')).toBe('C')
  })

  it('a listener hears the Rio OUT its cable comes from, on any Rio (mixer jack Y<unit>.OUTn)', () => {
    let ws = add(base(), 'cl5', 'rio3224d2', 'rio3224d2', 'wedge', 'iem', 'sub')
    ws = plug(ws, 'rio3224d2-1:OUT1', 'wedge-1:IN')
    ws = plug(plug(ws, 'rio3224d2-1:OUT3', 'iem-1:L'), 'rio3224d2-1:OUT4', 'iem-1:R')
    ws = plug(ws, 'rio3224d2-2:OUT5', 'sub-1:IN') // the second Rio (UNIT ID 2) is the mixer's too
    ws = toggleListen(ws, 'wedge-1')
    expect(listeners(ws)).toEqual([
      { place: 'C', sub: false, inputs: ['Y1.OUT1'] },
      { place: 'L', sub: true, inputs: ['Y2.OUT5'] },
    ])
    expect(listeners(toggleListen(ws, 'iem-1'))).toEqual([{ place: 'ST', sub: false, inputs: ['Y1.OUT3', 'Y1.OUT4'] }])
  })

  it('switching off a listener drops it; setHear keeps the rest', () => {
    let ws = add(base(), 'pa', 'sub')
    ws = toggleListen(setHear(ws, 'stage'), 'pa-1')
    expect(listenOf(ws)).toEqual({ hear: 'stage', on: ['sub-1'], side: {} })
    expect(listeners(ws)).toHaveLength(1)
  })
})

it('saved listening is checked: unknown devices and bad values drop, broken gives the opening one', () => {
  const ws = add(base(), 'pa', 'wedge')
  expect(parseListen({ hear: 'stage', on: ['wedge-1', 'gone-1', 5], side: { 'pa-1': 'R', 'wedge-1': 'X', 'gone-1': 'L' } }, ws))
    .toEqual({ hear: 'stage', on: ['wedge-1'], side: { 'pa-1': 'R' } })
  expect(parseListen({ hear: 'loud', on: [] }, ws)).toBeUndefined()
  // 'room' (where you stand) lived on main for a few hours on 13 Dec 2026: it reads as the stage
  expect(parseListen({ hear: 'room', on: ['wedge-1'] }, ws)?.hear).toBe('stage')
  expect(parseListen(null, ws)).toBeUndefined()
})

it('a PA or sub added later is listened to; a removed device leaves the list', async () => {
  const { removeDevice } = await import('./workspace')
  let ws = toggleListen(setHear(add(base(), 'pa'), 'stage'), 'pa-1')
  ws = add(ws, 'sub', 'wedge')
  expect(listenOf(ws).on).toEqual(['sub-1'])
  expect(listenOf(removeDevice(ws, 'sub-1')).on).toEqual([])
})

it('a Rio switched off passes nothing: no input to the mixer, no output to the stage', () => {
  let ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'wedge'), 'builtin')
  ws = toggleListen(plug(ws, 'rio3224d2-1:OUT1', 'wedge-1:IN'), 'wedge-1')
  const off = { ...ws, deviceState: { 'rio3224d2-1': { power: false } } }
  expect(trackFeeds(off)).toEqual([])
  expect(listeners(off)).toEqual([{ place: 'C', sub: false, inputs: [null] }])
  expect(listeners(ws)).toEqual([{ place: 'C', sub: false, inputs: ['Y1.OUT1'] }])
})

it('Dinle means you hear it: from PHONES it switches to the stage; an in-ear is heard alone', () => {
  let ws = add(base(), 'pa', 'sub', 'wedge', 'iem')
  expect(listenOf(ws)).toMatchObject({ hear: 'phones', on: ['pa-1', 'sub-1'] })
  ws = toggleListen(ws, 'iem-1')
  expect(listenOf(ws)).toMatchObject({ hear: 'stage', on: ['iem-1'] })
  // nothing left listened: back to the mixer's headphones
  ws = toggleListen(ws, 'iem-1')
  expect(listenOf(ws)).toMatchObject({ hear: 'phones', on: [] })
  ws = toggleListen(toggleListen(ws, 'pa-1'), 'wedge-1')
  expect(listenOf(ws).on).toEqual(['pa-1', 'wedge-1'])
  ws = toggleListen(ws, 'iem-1')
  expect(listenOf(ws).on).toEqual(['iem-1'])
  ws = toggleListen(ws, 'wedge-1')
  expect(listenOf(ws).on).toEqual(['wedge-1'])
  ws = toggleListen(toggleListen(ws, 'pa-1'), 'pa-1')
  expect(listenOf(ws)).toMatchObject({ hear: 'stage', on: ['wedge-1'] })
  // back on PHONES, a listened device's Dinle brings the stage back and keeps it on
  ws = toggleListen(setHear(ws, 'phones'), 'wedge-1')
  expect(listenOf(ws)).toMatchObject({ hear: 'stage', on: ['wedge-1'] })
  expect(isHeard(ws, 'wedge-1')).toBe(true)
  expect(isHeard(setHear(ws, 'phones'), 'wedge-1')).toBe(false)
})

describe('two CL5s: FOH and monitor (Mert, 9 Aralık 2026)', () => {
  const two = () => plug(toggleSource(add(base(), 'cl5', 'cl5', 'rio3224d2', 'wedge'), 'builtin'), 'rio3224d2-1:OUT5', 'wedge-1:IN')

  it('the first CL5 is FOH, the second the monitor; one CL5 alone has no role', () => {
    const ws = two()
    expect(mixerRole(ws, 'cl5-1')).toBe('foh')
    expect(mixerRole(ws, 'cl5-2')).toBe('mon')
    expect(mixerRole(add(ws, 'x32'), 'x32-1')).toBe('rec')
    expect(mixerRole(ws, 'rio3224d2-1')).toBeNull()
    expect(mixerRole(add(base(), 'cl5'), 'cl5-1')).toBeNull()
  })

  it('PHONES is FOH\'s at first; a click picks the monitor\'s, also from the stage', () => {
    let ws = two()
    expect(phonesMixer(ws)).toBe('cl5-1')
    ws = setHear(ws, 'stage')
    ws = setPhones(ws, 'cl5-2')
    expect(listenOf(ws).hear).toBe('phones')
    expect(phonesMixer(ws)).toBe('cl5-2')
    // the stage and back: the monitor's PHONES stays picked
    ws = setHear(setHear(ws, 'stage'), 'phones')
    expect(phonesMixer(ws)).toBe('cl5-2')
  })

  it('on PHONES only the picked console sounds; on the stage both do, each through its own jacks', () => {
    let ws = setPhones(two(), 'cl5-2')
    expect(mixerHearing(ws, 'cl5-1')).toEqual({ hear: 'stage', listeners: [] })
    expect(mixerHearing(ws, 'cl5-2').hear).toBe('phones')
    ws = toggleListen(ws, 'wedge-1')
    const wedge = { place: 'C', sub: false, inputs: ['Y1.OUT5'] }
    expect(mixerHearing(ws, 'cl5-1')).toEqual({ hear: 'stage', listeners: [wedge] })
    expect(mixerHearing(ws, 'cl5-2')).toEqual({ hear: 'stage', listeners: [wedge] })
  })

  it('a removed or unknown PHONES console falls back to FOH; saved choice is checked', () => {
    const ws = setPhones(two(), 'cl5-2')
    expect(parseListen({ hear: 'phones', on: [], phones: 'cl5-2' }, ws)?.phones).toBe('cl5-2')
    expect(parseListen({ hear: 'phones', on: [], phones: 'nope' }, ws)?.phones).toBeUndefined()
    expect(phonesMixer({ ...ws, listen: { ...listenOf(ws), phones: 'gone' } })).toBe('cl5-1')
  })
})

describe('three mixers: which of them the computer plays', () => {
  const three = (rec: string) => toggleSource(add(base(), 'cl5', 'cl5', 'rio3224d2', rec), 'builtin')

  it('two CL5s next to a mixer they cannot sound with: only the PHONES of the one that plays', () => {
    const ws = setPhones(three('dm7'), 'cl5-2')
    expect(mixerHearing(ws, 'cl5-2').hear).toBe('phones')
    expect(mixerHearing(ws, 'cl5-1')).toEqual({ hear: 'stage', listeners: [] })
  })

  it('three CL5s: the one picked is heard, REC too', () => {
    const ws = setPhones(three('cl5'), 'cl5-3')
    expect(['cl5-1', 'cl5-2', 'cl5-3'].map((id) => mixerHearing(ws, id).hear)).toEqual(['stage', 'stage', 'phones'])
  })
})

describe('a Rio3224-D3\'s own PHONES (RM p.16, p.27-28)', () => {
  it('picked, the mixers give the speakers nothing; the mixer\'s PHONES again drops it', async () => {
    const { mixerPhones } = await import('./listen')
    const ws = add(base(), 'cl5', 'rio3224d3', 'wedge')
    const rio = ws.devices.find((d) => d.type === 'rio3224d3')!.id
    const cl5 = ws.devices.find((d) => d.type === 'cl5')!.id
    const picked = setPhones(ws, rio)
    expect(phonesRio(picked)).toBe(rio)
    expect(mixerHearing(picked, cl5)).toEqual({ hear: 'stage', listeners: [] })
    const back = mixerPhones(picked)
    expect(phonesRio(back)).toBeUndefined()
    expect(listenOf(back).hear).toBe('phones')
    expect(phonesRio(setHear(picked, 'stage'))).toBeUndefined()
  })
})

// Mert, 30 Aralık 2026: "rio dinlemeyi seçince neden siyah oluyor ekran (...) en son hangi mixerdeyse o kalsın rio için"
describe('a Rio3224-D3\'s PHONES with mixers that cannot sound together: the mixer last opened stays the one that plays', () => {
  const rio = 'rio3224d3-1'
  /** FOH PM7, MON DM7, REC CL5; the REC tab was the last one opened. */
  const onRec = () => followMixer(add(base(), 'pm7', 'dm7', 'cl5', 'rio3224d3'), 'cl5-1')

  it('picking the Rio keeps the CL5; opening another mixer changes only which one plays, the Rio stays heard', () => {
    let ws = setPhones(onRec(), rio)
    expect([phonesRio(ws), phonesMixer(ws)]).toEqual([rio, 'cl5-1'])
    ws = followMixer(ws, 'dm7-1')
    expect([phonesRio(ws), phonesMixer(ws)]).toEqual([rio, 'dm7-1'])
    ws = followMixer(ws, 'pm7-1')
    expect([phonesRio(ws), phonesMixer(ws)]).toEqual([rio, 'pm7-1'])
    // a tab that is not a mixer's, and the one that already plays, change nothing
    expect(followMixer(ws, rio)).toBe(ws)
    expect(followMixer(ws, 'pm7-1')).toBe(ws)
  })

  it('the stage and back, and a second pick, keep the mixer too', () => {
    const ws = setHear(setPhones(onRec(), rio), 'stage')
    expect(phonesMixer(ws)).toBe('cl5-1')
    expect(phonesMixer(setPhones(ws, rio))).toBe('cl5-1')
  })

  it('FOH, MON or REC picked: that mixer is heard, nothing of the Rio is left', () => {
    const ws = setPhones(setPhones(onRec(), rio), 'dm7-1')
    expect(phonesRio(ws)).toBeUndefined()
    expect(listenOf(ws)).toEqual({ ...listenOf(onRec()), phones: 'dm7-1' })
  })

  it('it is saved with the project; a project saved before this opens on FOH and follows the first tab opened', () => {
    const ws = setPhones(onRec(), rio)
    const read = parseListen(JSON.parse(JSON.stringify(ws.listen)), ws)
    expect(phonesMixer({ ...ws, listen: read })).toBe('cl5-1')
    const { mixer: _, ...old } = listenOf(ws)
    expect(phonesMixer({ ...ws, listen: old })).toBe('pm7-1')
    expect(phonesMixer(followMixer({ ...ws, listen: old }, 'cl5-1'))).toBe('cl5-1')
    expect(parseListen({ ...old, mixer: 'gone' }, ws)?.mixer).toBeUndefined()
  })

  it('the Rio taken out: the mixer that played is heard; the mixer taken out: FOH plays and the Rio stays heard', () => {
    const ws = setPhones(onRec(), rio)
    const noRio = removeDevice(ws, rio)
    expect([phonesRio(noRio), phonesMixer(noRio)]).toEqual([undefined, 'cl5-1'])
    expect(phonesMixer(followMixer(noRio, 'dm7-1'))).toBe('dm7-1')
    const noCl5 = removeDevice(ws, 'cl5-1')
    expect([phonesRio(noCl5), phonesMixer(noCl5)]).toEqual([rio, 'pm7-1'])
  })

  it('one mixer, and CL5s only: as before', () => {
    for (const types of [['cl5'], ['cl5', 'cl5']]) {
      const ws = add(base(), ...types, 'rio3224d3')
      expect(listenOf(setPhones(ws, rio))).toEqual({ ...listenOf(ws), phones: rio })
      expect(phonesMixer(setPhones(ws, rio))).toBe('cl5-1')
    }
  })
})

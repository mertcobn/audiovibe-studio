import { addDevice, connect, disconnect, emptyWorkspace, toggleSource, type Workspace } from './workspace'
import { isHeard, listenerPlace, listeners, listenOf, mixerRio, parseListen, setHear, setSide, toggleListen, trackInputs } from './listen'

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

describe('what the mixer hears', () => {
  it('the first Rio is the mixer\'s; the 26 tracks play into its IN 1-26', () => {
    const ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'rio3224d'), 'builtin')
    expect(mixerRio(ws)?.id).toBe('rio3224d2-1')
    expect(trackInputs(ws)).toEqual(Array.from({ length: 26 }, (_, i) => i + 1))
  })

  it('a moved channel plays into its new input; an unplugged one is silent', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2'), 'builtin')
    ws = disconnect(ws, 'rio3224d2-1:IN1')
    ws = plug(ws, 'builtin:CH1', 'rio3224d2-1:IN30')
    ws = disconnect(ws, 'rio3224d2-1:IN2')
    const t = trackInputs(ws)
    expect(t[0]).toBe(30)
    expect(t[1]).toBeNull()
  })

  it('through a splitter: source → splitter IN k → A k / B k → the Rio', () => {
    let ws = add(base(), 'cl5', 'splitter32', 'rio3224d2', 'rio3224d2')
    ws = toggleSource(ws, 'builtin')
    // the source wires itself to the first Rio; move CH1 and CH2 through the splitter
    ws = disconnect(disconnect(ws, 'rio3224d2-1:IN1'), 'rio3224d2-1:IN2')
    ws = plug(plug(ws, 'builtin:CH1', 'splitter-1:IN1'), 'builtin:CH2', 'splitter-1:IN2')
    ws = plug(ws, 'splitter-1:A1', 'rio3224d2-1:IN1')
    ws = plug(ws, 'splitter-1:B2', 'rio3224d2-2:IN2')
    const t = trackInputs(ws)
    expect(t[0]).toBe(1)
    expect(t[1]).toBeNull() // CH2 reaches the second Rio only: the mixer does not hear it
  })

  it('without the site\'s sounds, or without a Rio, nothing plays', () => {
    expect(trackInputs(add(base(), 'cl5', 'rio3224d2')).every((x) => x === null)).toBe(true)
    expect(trackInputs(toggleSource(add(base(), 'cl5'), 'builtin')).every((x) => x === null)).toBe(true)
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

  it('a listener hears the Rio OUT its cable comes from (CL5 jack RIO n)', () => {
    let ws = add(base(), 'cl5', 'rio3224d2', 'rio3224d2', 'wedge', 'iem', 'sub')
    ws = plug(ws, 'rio3224d2-1:OUT1', 'wedge-1:IN')
    ws = plug(plug(ws, 'rio3224d2-1:OUT3', 'iem-1:L'), 'rio3224d2-1:OUT4', 'iem-1:R')
    ws = plug(ws, 'rio3224d2-2:OUT5', 'sub-1:IN') // the second Rio: not the mixer's
    ws = toggleListen(ws, 'wedge-1')
    expect(listeners(ws)).toEqual([
      { place: 'C', sub: false, inputs: ['RIO1'] },
      { place: 'L', sub: true, inputs: [null] },
    ])
    expect(listeners(toggleListen(ws, 'iem-1'))).toEqual([{ place: 'ST', sub: false, inputs: ['RIO3', 'RIO4'] }])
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
  expect(trackInputs(off).every((x) => x === null)).toBe(true)
  expect(listeners(off)).toEqual([{ place: 'C', sub: false, inputs: [null] }])
  expect(listeners(ws)).toEqual([{ place: 'C', sub: false, inputs: ['RIO1'] }])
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

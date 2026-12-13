import { listenOf, mixerHearing, parseListen, toggleListen } from './listen'
import { addStageItem, removeStageItem, setEars, setStandAt, type SubKind } from './stage'
import { roomListeners, setRoom, speakerGains } from './stageListen'
import { addDevice, connect, emptyWorkspace, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(type)
  return r.ws
}
function plug(ws: Workspace, from: string, to: string) {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(`${from} → ${to}: ${r.error}`)
  return r.ws
}
const db = (g: number) => 20 * Math.log10(g)
const power = ([l, r]: [number, number]) => Math.hypot(l, r)

/** CL5 + Rio, PA L/R on OUT 1/2, wedges on OUT 3/4, subs on OUT 5/6 (or 5), an IEM on OUT 7/8. */
function rig(subs: SubKind = 'stacks') {
  let ws = add(add(base(), 'cl5'), 'rio3224d')
  ws = addStageItem(ws, 'pa')
  ws = addStageItem(ws, 'wedge')
  ws = addStageItem(ws, 'wedge')
  ws = addStageItem(ws, 'sub', { subs: { kind: subs, boxes: subs === 'cardioid' ? 6 : 2 } })
  ws = addStageItem(ws, 'iem')
  ws = plug(ws, 'rio3224d-1:OUT1', 'pa-1:IN')
  ws = plug(ws, 'rio3224d-1:OUT2', 'pa-2:IN')
  ws = plug(ws, 'rio3224d-1:OUT3', 'wedge-1:IN')
  ws = plug(ws, 'rio3224d-1:OUT4', 'wedge-2:IN')
  ws = plug(ws, 'rio3224d-1:OUT5', 'sub-1:IN')
  if (ws.devices.some((d) => d.id === 'sub-2')) ws = plug(ws, 'rio3224d-1:OUT6', 'sub-2:IN')
  ws = plug(ws, 'rio3224d-1:OUT7', 'iem-1:L')
  ws = plug(ws, 'rio3224d-1:OUT8', 'iem-1:R')
  return setRoom(ws)
}

it('at FOH PA L is louder left than right, PA R the other way', () => {
  const g = speakerGains(rig(), 'foh')
  const [l, r] = g.get('pa-1')!
  expect(l).toBeGreaterThan(r)
  const [l2, r2] = g.get('pa-2')!
  expect(r2).toBeGreaterThan(l2)
})

it('a wedge is loudest at its own spot, and far quieter at FOH', () => {
  const ws = rig()
  const at1 = speakerGains(ws, 'wedge-1')
  expect(power(at1.get('wedge-1')!)).toBeGreaterThan(power(at1.get('wedge-2')!))
  expect(power(at1.get('wedge-1')!)).toBeGreaterThan(power(at1.get('pa-1')!))
  const foh = speakerGains(ws, 'foh')
  expect(db(power(foh.get('wedge-1')!)) - db(power(foh.get('pa-1')!))).toBeLessThan(-15)
})

it('cardioid subs are 15 dB down on stage, full at FOH; endfire 12 dB', () => {
  const stacks = rig('stacks')
  const card = rig('cardioid')
  const sub = (ws: Workspace, at: string) => power(speakerGains(ws, at).get('sub-1')!)
  expect(db(sub(card, 'wedge-1')) - db(sub(stacks, 'wedge-1'))).toBeCloseTo(-15, 1)
  expect(db(sub(card, 'foh')) - db(sub(stacks, 'foh'))).toBeCloseTo(0, 1)
  const ef = rig('endfire')
  const ce = rig('center')
  // endfire (−12) throws far less to the stage than a center array (−3)
  expect(db(sub(ef, 'wedge-1')) - db(sub(ce, 'wedge-1'))).toBeLessThan(-7)
})

it('worn IEM at its spot: only that IEM is heard, in stereo', () => {
  const ws = setEars(setStandAt(rig(), 'iem-1'), true)
  const l = roomListeners(ws, 'cl5-1')
  expect(l).toEqual([{ place: 'ST', sub: false, inputs: ['Y1.OUT7', 'Y1.OUT8'], gains: [1, 1] }])
})

it('without the IEM in, the stage speakers are heard and the IEM is not', () => {
  const l = roomListeners(setStandAt(rig(), 'iem-1'), 'cl5-1')
  expect(l.some((x) => x.place === 'ST')).toBe(false)
  expect(l.length).toBe(6) // PA L/R, 2 wedges, 2 subs
  expect(l.filter((x) => x.sub)).toHaveLength(2)
})

it('a removed spot falls back to FOH', () => {
  let ws = setStandAt(rig(), 'wedge-2')
  ws = removeStageItem(ws, 'wedge-2')
  expect(roomListeners(ws, 'cl5-1')).toEqual(roomListeners(setStandAt(ws, 'foh'), 'cl5-1'))
})

it('uncabled speakers give no listener', () => {
  const ws = setRoom(addStageItem(addStageItem(add(base(), 'cl5'), 'pa'), 'wedge'))
  expect(roomListeners(ws, 'cl5-1')).toEqual([])
})

it('room hearing goes to the engine as stage listening; parseListen keeps room', () => {
  const ws = rig()
  expect(listenOf(ws).hear).toBe('room')
  const h = mixerHearing(ws, 'cl5-1')
  expect(h.hear).toBe('stage')
  expect(h.listeners).toHaveLength(6)
  expect(parseListen(listenOf(ws), ws)?.hear).toBe('room')
})

it('Yalnız bunu dinle from room hearing listens to that device alone', () => {
  const ws = toggleListen(rig(), 'wedge-1')
  expect(listenOf(ws)).toMatchObject({ hear: 'stage', on: ['wedge-1'] })
})

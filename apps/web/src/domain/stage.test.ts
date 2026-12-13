import { addStageItem, canAddStage, moveSlot, parseStage, removeStageItem, setEars, setPaKind, setStandAt, setSubArray, sideOf, stageOf, STAGE_LIMITS } from './stage'
import { addDevice, connect, emptyWorkspace, removeDevice, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
const withRio = () => {
  const r = addDevice(base(), 'rio3224d')
  if (!r.ok) throw new Error('rio')
  return r.ws
}
const plug = (ws: Workspace, from: string, to: string) => {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(r.error)
  return r.ws
}
const labels = (ws: Workspace) => ws.devices.map((d) => d.label)

it('PA adds PA L and PA R without cables', () => {
  const ws = addStageItem(withRio(), 'pa', { pa: 'array' })
  expect(labels(ws)).toEqual(['Rio3224-D 1', 'PA L', 'PA R'])
  expect(ws.cables).toEqual([])
  expect(stageOf(ws).pa).toBe('array')
  expect(sideOf(ws, 'pa-1')).toBe('L')
  expect(sideOf(ws, 'pa-2')).toBe('R')
})

it('a second PA is refused', () => {
  const ws = addStageItem(base(), 'pa')
  expect(canAddStage(ws, 'pa')).toBe(false)
  expect(addStageItem(ws, 'pa')).toBe(ws)
})

it('side fill comes as a pair too', () => {
  const ws = addStageItem(base(), 'sidefill')
  expect(labels(ws)).toEqual(['Side fill L', 'Side fill R'])
  expect(canAddStage(ws, 'sidefill')).toBe(false)
})

it('sub stacks add Sub L and Sub R; endfire adds one Sub', () => {
  const st = addStageItem(base(), 'sub', { subs: { kind: 'stacks', boxes: 4 } })
  expect(labels(st)).toEqual(['Sub L', 'Sub R'])
  expect(stageOf(st).subs).toEqual({ kind: 'stacks', boxes: 4 })
  const ef = addStageItem(base(), 'sub', { subs: { kind: 'endfire', boxes: 3 } })
  expect(labels(ef)).toEqual(['Sub'])
  expect(sideOf(ef, 'sub-1')).toBe('C')
  expect(canAddStage(ef, 'sub')).toBe(false)
})

it('sub boxes over 8 are refused and boxes are clamped to the arrangement range', () => {
  expect(STAGE_LIMITS.subBoxes).toBe(8)
  expect(stageOf(addStageItem(base(), 'sub', { subs: { kind: 'stacks', boxes: 20 } })).subs.boxes).toBe(8)
  expect(stageOf(addStageItem(base(), 'sub', { subs: { kind: 'endfire', boxes: 8 } })).subs.boxes).toBe(4)
  expect(stageOf(addStageItem(base(), 'sub', { subs: { kind: 'cardioid', boxes: 2 } })).subs.boxes).toBe(6)
  // stacks keep an even count: a box a side
  expect(stageOf(addStageItem(base(), 'sub', { subs: { kind: 'stacks', boxes: 3 } })).subs.boxes).toBe(4)
})

it('wedge 17 is refused; IEM 16 is refused (tonmeister counts)', () => {
  let ws = base()
  for (let i = 0; i < 16; i++) ws = addStageItem(ws, 'wedge')
  expect(canAddStage(ws, 'wedge')).toBe(false)
  expect(addStageItem(ws, 'wedge')).toBe(ws)
  ws = addStageItem(ws, 'tonmeister')
  for (let i = 0; i < 14; i++) ws = addStageItem(ws, 'iem')
  expect(canAddStage(ws, 'iem')).toBe(false)
  expect(canAddStage(ws, 'tonmeister')).toBe(false)
})

it('new wedges and IEMs go to the end of order', () => {
  let ws = addStageItem(base(), 'wedge')
  ws = addStageItem(ws, 'iem')
  ws = addStageItem(ws, 'wedge')
  expect(stageOf(ws).order).toEqual(['wedge-1', 'iem-1', 'wedge-2'])
})

it('removing PA L removes PA R and their cables', () => {
  let ws = addStageItem(withRio(), 'pa')
  ws = plug(ws, 'rio3224d-1:OUT1', 'pa-1:IN')
  ws = plug(ws, 'rio3224d-1:OUT2', 'pa-2:IN')
  ws = removeStageItem(ws, 'pa-1')
  expect(ws.devices.map((d) => d.type)).toEqual(['rio3224d'])
  expect(ws.cables).toEqual([])
})

it('removing a wedge drops it from order and stand-at falls back to FOH', () => {
  let ws = addStageItem(base(), 'wedge')
  ws = addStageItem(ws, 'wedge')
  ws = setStandAt(ws, 'wedge-1')
  ws = removeStageItem(ws, 'wedge-1')
  expect(stageOf(ws).order).toEqual(['wedge-2'])
  expect(stageOf(ws).at).toBe('foh')
  // the plain remove (device tab menu) does the same
  ws = removeDevice(setStandAt(ws, 'wedge-2'), 'wedge-2')
  expect(stageOf(ws)).toMatchObject({ order: [], at: 'foh' })
})

it('stacks → endfire keeps Sub L\'s cable', () => {
  let ws = addStageItem(withRio(), 'sub', { subs: { kind: 'stacks', boxes: 2 } })
  ws = plug(ws, 'rio3224d-1:OUT5', 'sub-1:IN')
  ws = plug(ws, 'rio3224d-1:OUT6', 'sub-2:IN')
  ws = setSubArray(ws, { kind: 'endfire', boxes: 3 })
  expect(labels(ws)).toEqual(['Rio3224-D 1', 'Sub'])
  expect(ws.cables).toEqual([{ from: 'rio3224d-1:OUT5', to: 'sub-1:IN' }])
  expect(stageOf(ws).subs).toEqual({ kind: 'endfire', boxes: 3 })
})

it('endfire → cardioid adds Sub R without a cable', () => {
  let ws = addStageItem(withRio(), 'sub', { subs: { kind: 'endfire', boxes: 2 } })
  ws = plug(ws, 'rio3224d-1:OUT5', 'sub-1:IN')
  ws = setSubArray(ws, { kind: 'cardioid', boxes: 8 })
  expect(labels(ws)).toEqual(['Rio3224-D 1', 'Sub L', 'Sub R'])
  expect(ws.cables).toEqual([{ from: 'rio3224d-1:OUT5', to: 'sub-1:IN' }])
})

it('setPaKind and setEars are saved', () => {
  let ws = setPaKind(addStageItem(base(), 'pa'), 'array')
  ws = setEars(ws, true)
  expect(stageOf(ws)).toMatchObject({ pa: 'array', ears: true })
})

it('moveSlot reorders and clamps', () => {
  let ws = base()
  for (let i = 0; i < 3; i++) ws = addStageItem(ws, 'wedge')
  ws = moveSlot(ws, 'wedge-3', 0)
  expect(stageOf(ws).order).toEqual(['wedge-3', 'wedge-1', 'wedge-2'])
  ws = moveSlot(ws, 'wedge-3', 99)
  expect(stageOf(ws).order).toEqual(['wedge-1', 'wedge-2', 'wedge-3'])
  expect(moveSlot(ws, 'nope', 0)).toBe(ws)
})

it('stageOf derives a default for old projects', () => {
  let ws = base()
  for (const t of ['pa', 'pa', 'sub', 'sub', 'sub', 'wedge', 'iem']) {
    const r = addDevice(ws, t === 'sub' && ws.devices.filter((d) => d.type === 'sub').length >= 2 ? 'wedge' : t)
    if (r.ok) ws = r.ws
  }
  const s = stageOf(ws)
  expect(s).toEqual({ pa: 'point', subs: { kind: 'stacks', boxes: 2 }, order: ['wedge-1', 'wedge-2', 'iem-1'], at: 'foh' })
  expect(ws.stage).toBeUndefined()
})

it('parseStage drops unknown ids and bad kinds', () => {
  const ws = addStageItem(addStageItem(base(), 'wedge'), 'wedge')
  expect(parseStage('x', ws)).toBeUndefined()
  expect(parseStage({ pa: 'huge', subs: { kind: 'stacks', boxes: 2 }, order: [], at: 'foh' }, ws)).toBeUndefined()
  expect(parseStage({ pa: 'point', subs: { kind: 'stacks', boxes: 99 }, order: ['wedge-2', 'ghost'], at: 'ghost', plan: true }, ws))
    .toEqual({ pa: 'point', subs: { kind: 'stacks', boxes: 8 }, order: ['wedge-2', 'wedge-1'], at: 'foh', plan: true })
})

it('wedges added some other way join the end of the order', () => {
  let ws = addStageItem(base(), 'wedge')
  const r = addDevice(ws, 'wedge')
  if (!r.ok) throw new Error()
  ws = r.ws
  expect(stageOf(ws).order).toEqual(['wedge-1', 'wedge-2'])
})

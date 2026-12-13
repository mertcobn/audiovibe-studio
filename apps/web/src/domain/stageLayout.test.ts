import { addStageItem, moveSlot, setSubArray } from './stage'
import { cablePath, DEPTH, layoutStage, MAX_WIDTH, MIN_GAP, MIN_WIDTH, type Layout } from './stageLayout'
import { addDevice, emptyWorkspace, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
const add = (ws: Workspace, type: string) => {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(type)
  return r.ws
}
const many = (ws: Workspace, kind: 'wedge' | 'iem', n: number) => Array.from({ length: n }).reduce<Workspace>((w) => addStageItem(w, kind), ws)
const item = (l: Layout, deviceId: string, kind?: string) => l.items.find((i) => i.deviceId === deviceId && (!kind || i.kind === kind))!

it('an empty stage is MIN_WIDTH wide with FOH and side spots', () => {
  const l = layoutStage(base())
  expect(l.width).toBe(MIN_WIDTH)
  expect(l.depth).toBe(DEPTH)
  expect(l.spots.map((s) => s.id)).toEqual(['foh', 'side'])
  expect(l.items.map((i) => i.kind)).toEqual(['riser'])
})

it('16 wedges widen the stage and never overlap', () => {
  const l = layoutStage(many(base(), 'wedge', 16))
  const xs = l.items.filter((i) => i.kind === 'wedge').map((i) => i.at.x)
  expect(xs).toHaveLength(16)
  expect(l.width).toBeGreaterThan(MIN_WIDTH)
  for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1]).toBeGreaterThanOrEqual(MIN_GAP)
  // every wedge stays on the stage
  for (const x of xs) expect(Math.abs(x)).toBeLessThan(l.width / 2)
})

it('width stops at MAX_WIDTH', () => {
  const ws = many(many(base(), 'wedge', 16), 'iem', 15)
  expect(layoutStage(ws).width).toBe(MAX_WIDTH)
})

it('the stage grows step by step and earlier wedges keep their order', () => {
  let ws = base()
  let last = 0
  for (let n = 1; n <= 16; n++) {
    ws = addStageItem(ws, 'wedge')
    const l = layoutStage(ws)
    expect(l.width).toBeGreaterThanOrEqual(last)
    last = l.width
    const xs = l.items.filter((i) => i.kind === 'wedge').map((i) => i.at.x)
    expect([...xs].sort((a, b) => a - b)).toEqual(xs)
  }
})

it('PA L is on the left wing and faces the audience; array is flown', () => {
  const l = layoutStage(addStageItem(base(), 'pa', { pa: 'array' }))
  const L = item(l, 'pa-1')
  const R = item(l, 'pa-2')
  expect(L.at.x).toBeLessThan(-l.width / 2)
  expect(R.at.x).toBeGreaterThan(l.width / 2)
  expect(L.facing).toBe(0)
  expect(L.flown).toBe(true)
})

it('cardioid stacks have one reversed box per side', () => {
  const l = layoutStage(addStageItem(base(), 'sub', { subs: { kind: 'cardioid', boxes: 8 } }))
  for (const id of ['sub-1', 'sub-2']) {
    const s = item(l, id)
    expect(s.boxes).toHaveLength(4)
    expect(s.reversed).toEqual([1])
  }
})

it('endfire boxes line up towards the audience in the middle', () => {
  const l = layoutStage(addStageItem(base(), 'sub', { subs: { kind: 'endfire', boxes: 3 } }))
  const s = item(l, 'sub-1')
  expect(s.boxes!.map((b) => b.x)).toEqual([0, 0, 0])
  const ys = s.boxes!.map((b) => b.y)
  expect(ys[1]).toBeGreaterThan(ys[0])
  expect(ys[2]).toBeGreaterThan(ys[1])
  expect(ys[0]).toBeGreaterThan(0)
})

it('center array boxes sit side by side in front', () => {
  const s = item(layoutStage(setSubArray(addStageItem(base(), 'sub'), { kind: 'center', boxes: 4 })), 'sub-1')
  expect(s.boxes).toHaveLength(4)
  expect(new Set(s.boxes!.map((b) => b.y)).size).toBe(1)
})

it('order decides the wedge positions', () => {
  let ws = many(base(), 'wedge', 2)
  const before = layoutStage(ws)
  ws = moveSlot(ws, 'wedge-2', 0)
  const after = layoutStage(ws)
  expect(item(after, 'wedge-2').at.x).toBe(item(before, 'wedge-1').at.x)
})

it('IEMs: a bodypack on the stage and a transmitter in monitor world; spots for each', () => {
  const l = layoutStage(addStageItem(addStageItem(base(), 'wedge'), 'iem'))
  const pack = item(l, 'iem-1', 'iem')
  const tx = item(l, 'iem-1', 'tx')
  expect(pack.at.y).toBeLessThan(0)
  expect(tx.at.x).toBeLessThan(-l.width / 2)
  expect(l.spots.map((s) => s.id)).toEqual(['foh', 'side', 'wedge-1', 'iem-1'])
})

it('mixers: the first at FOH, the second in monitor world; stage boxes upstage', () => {
  let ws = add(add(base(), 'cl5'), 'cl5')
  ws = add(add(ws, 'rio3224d'), 'splitter32')
  const l = layoutStage(ws)
  expect(item(l, 'cl5-1').at.y).toBeGreaterThan(10)
  expect(item(l, 'cl5-2').at.x).toBeLessThan(-l.width / 2)
  expect(item(l, 'rio3224d-1').at.y).toBeLessThan(-DEPTH + 1)
  expect(item(l, 'splitter-1').kind).toBe('splitter')
})

it('old projects with extra boxes still draw every device', () => {
  let ws = base()
  for (const t of ['pa', 'pa', 'sidefill', 'sidefill', 'sub', 'sub']) ws = add(ws, t)
  ws = { ...ws, devices: [...ws.devices, { id: 'pa-3', type: 'pa', label: 'PA 3' }, { id: 'sub-3', type: 'sub', label: 'Sub 3' }, ...Array.from({ length: 20 }, (_, i) => ({ id: `wedge-${i + 1}`, type: 'wedge', label: `W${i}` }))] }
  const l = layoutStage(ws)
  for (const d of ws.devices) expect(l.items.some((i) => i.deviceId === d.id)).toBe(true)
  expect(item(l, 'pa-3').at.x).not.toBe(item(l, 'pa-1').at.x)
})

it('a cable path starts at the host, ends at the device and runs behind the wedge row', () => {
  let ws = add(base(), 'rio3224d')
  ws = many(ws, 'wedge', 5)
  const l = layoutStage(ws)
  const p = cablePath(l, 'rio3224d-1', 'wedge-3')
  expect(p[0]).toEqual(item(l, 'rio3224d-1').at)
  expect(p[p.length - 1]).toEqual(item(l, 'wedge-3').at)
  const wedgeY = item(l, 'wedge-1').at.y
  // no horizontal run along the wedges themselves
  for (let k = 1; k < p.length - 1; k++) if (p[k].y === p[k + 1]?.y) expect(p[k].y).not.toBe(wedgeY)
  // IEM cables go to the transmitter
  ws = addStageItem(ws, 'iem')
  const l2 = layoutStage(ws)
  const q = cablePath(l2, 'rio3224d-1', 'iem-1')
  expect(q[q.length - 1]).toEqual(item(l2, 'iem-1', 'tx').at)
  // a second cable in the same lane sits beside the first
  expect(cablePath(l, 'rio3224d-1', 'wedge-3', 1)[1]).not.toEqual(p[1])
})

it('layout is the same for the same workspace (pure)', () => {
  const ws = addStageItem(many(base(), 'wedge', 3), 'pa')
  expect(layoutStage(ws)).toEqual(layoutStage(ws))
})

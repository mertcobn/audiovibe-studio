import { describe, expect, it } from 'vitest'
import { addStageItem, withBasics, type StageKind } from './stage'
import { cablePath, layoutStage, type Rect } from './stageLayout'
import { addDevice, emptyWorkspace, moveDevice, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
const add = (ws: Workspace, ...types: string[]) => types.reduce((w, t) => { const r = addDevice(w, t); if (!r.ok) throw new Error(t); return r.ws }, ws)
const stage = (ws: Workspace, ...kinds: StageKind[]) => kinds.reduce(addStageItem, ws)
const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const inside = (a: Rect, w: number, h: number) => a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h

function full() {
  let ws = withBasics(add(base(), 'cl5', 'x32', 'rio3224d', 'rio3224d2', 'rio3224d3'))
  ws = stage(ws, 'sidefill', ...Array<StageKind>(5).fill('wedge'), ...Array<StageKind>(5).fill('iem'))
  return ws
}

describe('layoutStage', () => {
  it('draws a card for each speaker and in-ear, a plate for each stage box and mixer', () => {
    const l = layoutStage(withBasics(add(base(), 'cl5', 'rio3224d3')))
    expect(l.cards.map((c) => c.deviceId).sort()).toEqual(['iem-1', 'iem-2', 'pa-1', 'pa-2', 'sub-1', 'sub-2', 'tonmeister-1', 'wedge-1', 'wedge-2', 'wedge-3'])
    expect(l.plates.map((p) => [p.deviceId, p.jacks.length, p.at])).toEqual([['rio3224d3-1', 20, 'box'], ['cl5-1', 9, 'foh']])
    expect(l.areas.mon).toBeNull()
    expect(l.plates.map((p) => p.jacks.at(-1)!.short)).toEqual(['D23', 'D'])
  })
  it('stage boxes upstage, IEMs behind the wedges, PA and sub at the corners, mixers at FOH', () => {
    const l = layoutStage(stage(withBasics(add(base(), 'cl5', 'rio3224d3')), 'wedge', 'iem', 'tonmeister', 'sidefill'))
    const card = (id: string) => l.cards.find((c) => c.deviceId === id)!
    const rio = l.plates[0]
    expect(rio.y + rio.h).toBeLessThan(card('iem-1').y)
    expect(card('iem-1').y + card('iem-1').h).toBeLessThan(card('wedge-1').y)
    expect(card('pa-1').x + card('pa-1').w).toBeLessThanOrEqual(l.areas.stage.x)
    expect(card('pa-2').x).toBeGreaterThanOrEqual(l.areas.stage.x + l.areas.stage.w)
    expect(card('sub-1').y).toBeGreaterThan(card('pa-1').y)
    expect(card('sidefill-1').x).toBeLessThan(card('iem-1').x)
    expect(card('sidefill-2').x).toBeGreaterThan(card('iem-1').x)
    const foh = l.areas.foh
    expect(overlap(card('tonmeister-1'), foh)).toBe(true)
    expect(overlap(l.plates[1], foh)).toBe(true)
  })
  it('the monitor mixer (second mixer) sits at the side of the stage, the FOH mixer stays in the audience', () => {
    const l = layoutStage(withBasics(add(base(), 'cl5', 'x32', 'rio3224d3')))
    const plate = (id: string) => l.plates.find((p) => p.deviceId === id)!
    const mon = l.areas.mon!
    expect(plate('cl5-1').at).toBe('foh')
    expect(plate('x32-1').at).toBe('mon')
    expect(overlap(plate('cl5-1'), l.areas.foh)).toBe(true)
    expect(overlap(plate('x32-1'), l.areas.foh)).toBe(false)
    expect(overlap(plate('x32-1'), mon)).toBe(true)
    expect(mon.y).toBeLessThan(l.areas.stage.y + l.areas.stage.h)
    expect(plate('x32-1').y + plate('x32-1').h).toBeLessThanOrEqual(l.areas.stage.y + l.areas.stage.h)
    const pa = l.cards.find((c) => c.deviceId === 'pa-2')!
    expect(mon.x).toBeGreaterThanOrEqual(pa.x + pa.w)
  })
  it('moving the tabs changes which mixer is at the side of the stage', () => {
    const ws = moveDevice(withBasics(add(base(), 'cl5', 'x32', 'rio3224d3')), 'x32-1', 0)
    const l = layoutStage(ws)
    expect(l.plates.find((p) => p.deviceId === 'x32-1')!.at).toBe('foh')
    expect(l.plates.find((p) => p.deviceId === 'cl5-1')!.at).toBe('mon')
  })
  it('the recording mixer (third mixer) sits at the other side of the stage, clear of everything', () => {
    const l = layoutStage(add(full(), 'dm7'))
    const plate = l.plates.find((p) => p.deviceId === 'dm7-1')!
    const rec = l.areas.rec!
    expect(plate.at).toBe('rec')
    expect(overlap(plate, rec)).toBe(true)
    expect(rec.x + rec.w).toBeLessThanOrEqual(l.cards.find((c) => c.deviceId === 'pa-1')!.x)
    expect(l.cards.some((c) => overlap(c, rec))).toBe(false)
    for (const p of l.plates) expect(inside(p, l.width, l.height)).toBe(true)
    expect(l.plates.filter((p) => p.at === 'foh').map((p) => p.deviceId)).toEqual(['cl5-1'])
    expect(layoutStage(full()).areas.rec).toBeNull()
  })
  it('a mono card has one input, an in-ear two (L, R)', () => {
    const l = layoutStage(stage(base(), 'wedge', 'iem'))
    expect(l.cards.find((c) => c.deviceId === 'wedge-1')!.inputs.map((i) => [i.end, i.label])).toEqual([['wedge-1:IN', 'IN']])
    expect(l.cards.find((c) => c.deviceId === 'iem-1')!.inputs.map((i) => [i.end, i.label])).toEqual([['iem-1:L', 'L'], ['iem-1:R', 'R']])
  })
  it('the fullest stage: nothing overlaps, everything fits, jacks stay apart', () => {
    const l = layoutStage(full())
    const boxes: Rect[] = [...l.cards, ...l.plates]
    for (const b of boxes) expect(inside(b, l.width, l.height)).toBe(true)
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlap(boxes[i], boxes[j])).toBe(false)
    const jacks = l.plates.flatMap((p) => p.jacks)
    for (let i = 0; i < jacks.length; i++) for (let j = i + 1; j < jacks.length; j++)
      expect(Math.hypot(jacks[i].x - jacks[j].x, jacks[i].y - jacks[j].y)).toBeGreaterThan(30)
    // 2600 + sahne kenarı (MON, ikinci mikser)
    expect(l.width).toBeLessThanOrEqual(2700)
  })
  it('an empty project still has a stage', () => {
    const l = layoutStage(base())
    expect(l.cards).toEqual([])
    expect(l.areas.stage.w).toBeGreaterThan(0)
  })
})

describe('cablePath', () => {
  it('leaves the input downwards and enters a stage box jack from below, a FOH jack from above', () => {
    expect(cablePath({ x: 10, y: 20 }, { x: 100, y: 5 }, 'down')).toBe('M10 20 C10 130, 100 145, 100 5')
    expect(cablePath({ x: 10, y: 20 }, { x: 100, y: 500 }, 'up')).toBe('M10 20 C10 130, 100 360, 100 500')
  })
  it('enters a REC jack from the right', () => {
    expect(cablePath({ x: 900, y: 20 }, { x: 100, y: 100 }, 'right')).toBe('M900 20 C900 130, 240 100, 100 100')
  })
  it('enters a side-stage (MON) jack from the left', () => {
    expect(cablePath({ x: 10, y: 20 }, { x: 900, y: 100 }, 'left')).toBe('M10 20 C10 130, 760 100, 900 100')
  })
})

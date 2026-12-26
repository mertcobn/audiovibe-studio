import { describe, expect, it } from 'vitest'
import { listenOf } from './listen'
import { addStageItem, canAddStage, isFixed, needsBasics, plugCable, removeStageItem, unplugJack, withBasics } from './stage'
import { addDevice, emptyWorkspace, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
const add = (ws: Workspace, ...types: string[]) => types.reduce((w, t) => { const r = addDevice(w, t); if (!r.ok) throw new Error(t); return r.ws }, ws)
const labels = (ws: Workspace) => ws.devices.map((d) => d.label)

describe('PA and subs come ready', () => {
  it('a stage without them gets PA L/R and Sub L/R, without cables, listened to', () => {
    const ws = add(base(), 'cl5')
    expect(needsBasics(ws)).toBe(true)
    const next = withBasics(ws)
    expect(labels(next)).toEqual(['CL5 1', 'PA L', 'PA R', 'Sub L', 'Sub R', 'Wedge 1', 'Wedge 2', 'Wedge 3', 'IEM 1', 'IEM 2', 'Tonmeister IEM 1'])
    expect(next.cables).toEqual([])
    expect(listenOf(next).side).toMatchObject({ 'pa-1': 'L', 'pa-2': 'R', 'sub-1': 'L', 'sub-2': 'R' })
    expect(needsBasics(next)).toBe(false)
    expect(withBasics(next)).toBe(next)
  })
  it('an old project with one sub gets the second one', () => {
    const next = withBasics(add(base(), 'pa', 'pa', 'sub'))
    expect(next.devices.filter((d) => d.type === 'sub').map((d) => d.label)).toEqual(['Sub 1', 'Sub R'])
  })
  it('a stage that already has some gear is only topped up to 3 wedges, 2 IEMs, 1 Tonmeister', () => {
    const next = withBasics(add(base(), 'wedge', 'wedge', 'wedge', 'wedge', 'iem'))
    const count = (t: string) => next.devices.filter((d) => d.type === t).length
    expect([count('wedge'), count('iem'), count('tonmeister')]).toEqual([4, 2, 1])
  })
  it('PA and subs are not added again nor removed', () => {
    const ws = withBasics(base())
    expect(canAddStage(ws, 'pa')).toBe(false)
    expect(canAddStage(ws, 'sub')).toBe(false)
    expect(isFixed(ws.devices[0])).toBe(true)
    expect(removeStageItem(ws, 'pa-1')).toBe(ws)
  })
})

describe('adding and removing', () => {
  it('side fill comes as an L/R pair once and leaves as a pair', () => {
    let ws = addStageItem(base(), 'sidefill')
    expect(labels(ws)).toEqual(['Side fill L', 'Side fill R'])
    expect(canAddStage(ws, 'sidefill')).toBe(false)
    ws = removeStageItem(ws, 'sidefill-2')
    expect(ws.devices).toEqual([])
  })
  it('at most 8 wedges and 8 in-ears (Tonmeister counts)', () => {
    let ws = base()
    for (let i = 0; i < 10; i++) ws = addStageItem(ws, 'wedge')
    expect(ws.devices.filter((d) => d.type === 'wedge')).toHaveLength(8)
    expect(canAddStage(ws, 'wedge')).toBe(false)
    for (let i = 0; i < 7; i++) ws = addStageItem(ws, 'iem')
    ws = addStageItem(ws, 'tonmeister')
    expect(canAddStage(ws, 'iem')).toBe(false)
    expect(canAddStage(ws, 'tonmeister')).toBe(false)
  })
  it('a wedge goes with its cable', () => {
    let ws = addStageItem(add(base(), 'rio3224d3'), 'wedge')
    ws = plugCable(ws, 'wedge-1:IN', 'rio3224d3-1:OUT3')
    ws = removeStageItem(ws, 'wedge-1')
    expect(ws.cables).toEqual([])
  })
})

describe('cables', () => {
  const rig = () => addStageItem(addStageItem(add(base(), 'rio3224d3'), 'wedge'), 'wedge')
  it('a cable goes from the jack to the input', () => {
    const ws = plugCable(rig(), 'wedge-1:IN', 'rio3224d3-1:OUT5')
    expect(ws.cables).toEqual([{ from: 'rio3224d3-1:OUT5', to: 'wedge-1:IN' }])
  })
  it('moving the cable to another jack takes it out of the first', () => {
    let ws = plugCable(rig(), 'wedge-1:IN', 'rio3224d3-1:OUT5')
    ws = plugCable(ws, 'wedge-1:IN', 'rio3224d3-1:OUT6')
    expect(ws.cables).toEqual([{ from: 'rio3224d3-1:OUT6', to: 'wedge-1:IN' }])
  })
  it('a jack takes one cable: plugging into a used jack pulls the other one out', () => {
    let ws = plugCable(rig(), 'wedge-1:IN', 'rio3224d3-1:OUT5')
    ws = plugCable(ws, 'wedge-2:IN', 'rio3224d3-1:OUT5')
    expect(ws.cables).toEqual([{ from: 'rio3224d3-1:OUT5', to: 'wedge-2:IN' }])
  })
  it('pressing a used jack pulls its cable out', () => {
    const ws = unplugJack(plugCable(rig(), 'wedge-1:IN', 'rio3224d3-1:OUT5'), 'rio3224d3-1:OUT5')
    expect(ws.cables).toEqual([])
  })
  it('one AES/EBU connector is one jack: its second channel (OUT 18) takes nothing', () => {
    const ws = rig()
    expect(plugCable(ws, 'wedge-1:IN', 'rio3224d3-1:OUT18')).toBe(ws)
  })
})

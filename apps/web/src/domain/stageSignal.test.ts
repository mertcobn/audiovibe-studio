import { addStageItem } from './stage'
import { hotCables, outputLabel } from './stageSignal'
import { addDevice, connect, emptyWorkspace, setDeviceState, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-13T00:00:00.000Z' })
function add(ws: Workspace, type: string) {
  const r = addDevice(ws, type)
  if (!r.ok) throw new Error(type)
  return r.ws
}
function plug(ws: Workspace, from: string, to: string) {
  const r = connect(ws, from, to)
  if (!r.ok) throw new Error(r.error)
  return r.ws
}

it('a cable glows when the mixer jack it hangs on has signal', () => {
  let ws = addStageItem(addStageItem(add(add(base(), 'cl5'), 'rio3224d'), 'wedge'), 'wedge')
  ws = plug(ws, 'rio3224d-1:OUT3', 'wedge-1:IN')
  ws = plug(ws, 'cl5-1:OMNIOUT2', 'wedge-2:IN')
  expect(hotCables(ws, { 'Y1.OUT3': -12, OMNIOUT2: -80 })).toEqual(new Set(['wedge-1:IN']))
  expect(hotCables(ws, { 'Y1.OUT3': -Infinity, OMNIOUT2: -20 })).toEqual(new Set(['wedge-2:IN']))
})

it('X32 outputs are named by their routing; unknown ones have no name', () => {
  let ws = add(base(), 'x32')
  expect(outputLabel(ws, 'x32-1:OUT3')).toBeUndefined()
  ws = setDeviceState(ws, 'x32-1', { routing: { out: ['mainL', 'mainR', 'bus3', ...Array(13).fill('off')], aux: ['mtx2', 'monL', 'off', 'off', 'off', 'off'] } })
  expect(outputLabel(ws, 'x32-1:OUT1')).toBe('Main L')
  expect(outputLabel(ws, 'x32-1:OUT3')).toBe('MixBus 3')
  expect(outputLabel(ws, 'x32-1:OUT4')).toBeUndefined()
  expect(outputLabel(ws, 'x32-1:AUXOUT1')).toBe('Matrix 2')
  expect(outputLabel(ws, 'x32-1:AUXOUT2')).toBe('Monitor L')
  expect(outputLabel(add(base(), 'rio3224d'), 'rio3224d-1:OUT1')).toBeUndefined()
})

it('two CL5s: each cable follows the rear jack of its own console', () => {
  let ws = addStageItem(addStageItem(add(add(base(), 'cl5'), 'cl5'), 'wedge'), 'wedge')
  ws = plug(ws, 'cl5-1:OMNIOUT1', 'wedge-1:IN')
  ws = plug(ws, 'cl5-2:OMNIOUT1', 'wedge-2:IN')
  expect(hotCables(ws, { OMNIOUT1: -12, 'cl5-2:OMNIOUT1': -Infinity })).toEqual(new Set(['wedge-1:IN']))
  expect(hotCables(ws, { OMNIOUT1: -Infinity, 'cl5-2:OMNIOUT1': -12 })).toEqual(new Set(['wedge-2:IN']))
})

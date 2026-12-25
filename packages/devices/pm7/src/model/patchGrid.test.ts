import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton } from './panel'
import { outputSources, portSources } from './patch'
import { gridCols, gridRows, isPatched, patchCount, turnGrid } from './patchGrid'
import { createPm7State, type Pm7State } from './state'

const run = (...steps: ((d: Draft<Pm7State>) => void)[]) => steps.reduce((s, f) => produce(s, f), createPm7State())
const press = (id: string) => (d: Draft<Pm7State>) => pressButton(d, id)

describe('PATCH (OM p.156-161)', () => {
  it('INPUT: one port to many channels, never two ports to one channel', () => {
    let s = run(press('open|c|patch/in'), press('cell|in|0|0'), press('cell|in|1|0'))
    expect(s.patch.inputs.slice(0, 3)).toEqual(['OMNI 1', 'OMNI 1', ''])
    s = produce(s, press('cell|in|0|3'))
    expect(s.patch.inputs[0]).toBe('OMNI 4')
    s = produce(s, press('cell|in|0|3'))
    expect(s.patch.inputs[0]).toBe('')
  })
  it('SHOW PORT steps A, B, A+B; B patches INPUT B, A+B gives every channel two rows', () => {
    let s = run(press('open|c|patch/in'), press('show-port|'), press('cell|in|2|8'))
    expect(s.patch.inputsB[2]).toBe('AES 1')
    s = produce(s, press('show-port|'))
    expect(gridRows(s, 'in').slice(4, 6).map((r) => r.id)).toEqual(['ch 3', 'ch 3 B'])
    expect(isPatched(s, 'in', 5, 8)).toBe(true)
  })
  it('OUTPUT: one source to many ports, never two sources to one port; the counts', () => {
    const s = run(press('open|c|patch/out'), press('cell|out|0|0'), press('cell|out|0|1'), press('cell|out|1|1'))
    expect(s.patch.outputs.slice(0, 2)).toEqual(['mix 1', 'mix 2'])
    expect([patchCount(s, 'out', 'row', 0), patchCount(s, 'out', 'col', 1)]).toEqual([1, 1])
    const ids = gridRows(s, 'out').map((r) => r.id)
    expect(ids).toEqual(expect.arrayContaining(['st b r', 'mon a c', 'cue b r', 'tb']))
  })
  it('DIRECT OUT and RECORDING', () => {
    const s = run(press('cell|direct|4|12'), press('cell|rec|60|1'))
    expect(s.patch.dante[0]).toBe('dout 5')
    expect(s.patch.rec).toEqual(['', 'mtx 1'])
  })
  it('the knobs move the crosspoint and scroll; continuous patch lays a diagonal, × takes it back', () => {
    let s = run((d) => turnGrid(d, 'in', 'col', 20))
    expect([s.ui.patch.col[0], s.ui.patch.left[0]]).toEqual([20, 3])
    s = run(press('open|c|patch/in'), press('cont|start'), (d) => turnGrid(d, 'in', 'col', 3))
    expect(s.patch.inputs.slice(0, 5)).toEqual(['OMNI 1', 'OMNI 2', 'OMNI 3', 'OMNI 4', ''])
    expect(produce(s, press('cont|undo')).patch.inputs[0]).toBe('')
    const kept = produce(s, press('cont|ok'))
    expect([kept.ui.patch.cont, kept.patch.inputs[3]]).toEqual(['', 'OMNI 4'])
  })
  it('CLEAR ALL asks first and clears its own tab', () => {
    let s = run(press('open|c|patch/in'), press('cell|in|0|0'), press('cell|out|0|0'), press('clear-patch|'))
    expect(s.patch.inputs[0]).toBe('OMNI 1')
    s = produce(s, press('clear-patch|ok'))
    expect([s.patch.inputs[0], s.patch.outputs[0], s.ui.sub]).toEqual(['', 'mix 1', ''])
  })
  it('PORT-PORT: straight within LOCAL, between slots over SLOT BRIDGE, and it takes the port from OUTPUT', () => {
    let s = run(press('port-mode|LOCAL'))
    const at = (axis: 'row' | 'col', id: string) => (axis === 'row' ? gridRows(s, 'port').map((r) => r.id) : gridCols(s, 'port').map((c) => c.id)).indexOf(id)
    const link = (from: string, to: string) => { const [r, c] = [at('row', from), at('col', to)]; expect([r, c]).not.toContain(-1); s = produce(s, press(`cell|port|${r}|${c}`)) }
    link('OMNI 2', 'OUT 0')
    expect(portSources(s)).toEqual({ 0: 'OMNI 2' })
    link('OMNI 3', 'BI LOCAL 1')
    s = produce(s, press('port-mode|SLOT BRIDGE'))
    link('BI LOCAL 1', 'BO HY2 1')
    s = produce(s, press('port-mode|HY2'))
    link('BO HY2 1', 'OUT 12')
    expect(portSources(s)).toEqual({ 0: 'OMNI 2', 12: 'OMNI 3' })
    s = produce(s, press('cell|out|0|0'))
    expect(outputSources(s)[0]).toBe('')
  })
})

describe('NAME (OM p.158-160)', () => {
  it('name, colour, icon and template of a channel; TAB goes to the next', () => {
    let s = run(press('open|c|patch/name'), press('name|ch 1'), press('color|RED'), press('icon|Kick'), press('template|2'))
    expect(s.channels[0]).toMatchObject({ color: 'RED', icon: 'Kick', name: 'B.Dr' })
    s = [press('kbd-open|'), press('type|CLEAR'), press('type|SHIFT'), press('type|K'), press('type|SHIFT'), press('type|k'), press('type|LEFT'), press('type|i'), press('type|SPACE'), press('type|TAB')].reduce((x, f) => produce(x, f), s)
    expect(s.channels[0].name).toBe('Ki k')
    expect(s.ui.sub).toBe('name|ch 2|kbd')
    s = [press('type|DEL'), press('type|BS'), press('type|ENTER')].reduce((x, f) => produce(x, f), s)
    expect(s.channels[1].name).toBe('ch ')
    expect(s.ui.sub).toBe('')
  })
  it('a name has eight letters at most; COPY, CUT, PASTE', () => {
    const s = run(press('name|mute 3'), press('kbd-open|'), press('type|COPY'), press('type|PASTE'), press('type|CUT'))
    expect([s.muteNames[2], s.ui.kbd.clip]).toEqual(['', 'Mute 3Mu'])
  })
  it('SAVE AS TEMPLATE, then a template button keeps the name there', () => {
    let s = run(press('name|dca 1'), press('save-template|'), press('template|9'))
    expect(s.ui.sub).toBe('name|dca 1')
    s = produce(s, press('close'))
    s = [press('name|dca 2'), press('template|9')].reduce((x, f) => produce(x, f), s)
    expect(s.dcas[1].name).toBe('DCA 1')
  })
})

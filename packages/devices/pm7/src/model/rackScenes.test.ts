import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { RACK_ALL, RACK_ROWS } from './filters'
import { pressButton } from './panel'
import { mountAuto, mountGeq, mountPlug, setPlug, setBand } from './rack'
import { clearMix, globalPaste, recallScene, storeScene, togglePreview, sounding } from './scenes'
import { createPm7State, parsePm7State, type Pm7State } from './state'

type D = Draft<Pm7State>
const make = (fn: (d: D) => void, s = createPm7State()) => produce(s, fn)
/** Scene 1.00: a DUAL EQ on MIX 1, a GEQ on MIX 2 and an 8BandPEQ; then the console goes on with other settings. */
const stored = () => make((d) => {
  mountPlug(d, 0, 'RupertEQ773', 'DUAL', 'rack')
  d.rack.units[0].src = ['mix 1', 'mix 2']
  mountGeq(d, 0, '31BandGEQ', 'geq')
  setBand(d, 0, 3, 6)
  storeScene(d, 100, 'A')
  d.rack.units[0].bypass = [true, true]
  setBand(d, 0, 3, -6)
})
const recall = (s: Pm7State) => make((d) => { recallScene(d, 100) }, s)

describe('scenes with the racks', () => {
  it('keep what is mounted with its parameters, through a saved project too', () => {
    const s = make((d) => { mountPlug(d, 32, 'REV-X', '', 'rack'); recallScene(d, 100) }, parsePm7State(JSON.parse(JSON.stringify(stored()))))
    expect(Object.keys(s.rack.units)).toEqual(['0'])
    expect(s.rack.units[0]).toMatchObject({ bypass: [false, false], src: ['mix 1', 'mix 2'] })
    expect(s.rack.geq[0].gain[3]).toBe(6)
  })
  it('PARAM SAFE keeps one side; the scene does not carry the safe', () => {
    const s = recall(make((d) => { d.rack.units[0].safe[1] = true; d.rack.geq[0].safe = true }, stored()))
    expect(s.rack.units[0].bypass).toEqual([false, true])
    expect(s.rack.units[0].safe).toEqual([false, true])
    expect(s.rack.geq[0].gain[3]).toBe(-6)
  })
  it('SAFE ALLOCATION: only parameters, and only where the same type is mounted', () => {
    const s = recall(make((d) => { d.rack.safeAlloc = true; delete d.rack.geq[0]; mountGeq(d, 0, 'Flex15GEQ', 'geq'); mountPlug(d, 32, 'REV-X', '', 'rack') }, stored()))
    expect(Object.keys(s.rack.units)).toEqual(['0', '32'])
    expect(s.rack.units[0].bypass).toEqual([false, false])
    expect(s.rack.geq[0].type).toBe('Flex15GEQ')
    expect(s.rack.safeAlloc).toBe(true)
  })
  it('Focus: the switches of PLUG-IN / GEQ', () => {
    const press = (s: Pm7State, ...b: string[]) => b.reduce((v, x) => make((d) => pressButton(d, x), v), s)
    let s = make((d) => { d.scenes[0].focusOn = true; d.ui.popup = 'scene/focus/rack'; d.ui.sc.at = 100 }, stored())
    s = press(s, 'f-rack|1', `f-rack|${RACK_ROWS * 32}`)
    const r = recall(s)
    expect(r.rack.units[0].bypass).toEqual([false, true])
    expect(r.rack.geq[0].gain[3]).toBe(-6)
    const none = recall(make((d) => { delete d.rack.units[0] }, press(s, `f-rack|${RACK_ALL}`)))
    expect(none.rack.units).toEqual({})
  })
  it('RECALL SAFE shows and turns the safes of the racks', () => {
    const s = make((d) => { d.ui.popup = 'scene/safe/rack'; pressButton(d, 'f-rack|1'); pressButton(d, `f-rack|${RACK_ALL}`) }, stored())
    expect(s.rack.units[0].safe).toEqual([false, true])
    expect(s.rack.safeAlloc).toBe(true)
  })
  it('GLOBAL PASTE puts a plug-in into a stored scene', () => {
    const s = make((d) => { d.ui.popup = 'scene/paste/rack'; pressButton(d, 'f-rack|0'); expect(globalPaste(d, [100])).toEqual([]); recallScene(d, 100) }, stored())
    expect(s.rack.units[0].bypass).toEqual([true, false])
    expect(s.rack.geq[0].gain[3]).toBe(6)
  })
  it('the Automixer; CLEAR MIX DATA empties the racks; PREVIEW sounds the old ones', () => {
    const s = make((d) => { mountAuto(d, 32); d.rack.auto.ch[4].weight = -8; storeScene(d, 200, 'B'); d.rack.auto.ch[4].weight = 0; recallScene(d, 200) })
    expect(s.rack.auto.ch[4].weight).toBe(-8)
    expect(make((d) => clearMix(d), s).rack.auto.size).toBe(0)
    const p = make((d) => { togglePreview(d); setPlug(d, 0, 0, 'BPM', 100); clearMix(d) }, s)
    expect(sounding(p).rack.auto.size).toBe(32)
  })
})

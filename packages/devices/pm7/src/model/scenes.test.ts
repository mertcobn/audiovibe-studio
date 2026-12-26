import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { filterOf, setOther, setParams, setStrips } from './filters'
import { deleteScenes, duplicateScene, globalPaste, listUndo, recallScene, renameScene, sceneEdited, scenesShown, stepFades, storeScene, suggestNumber, togglePreview, undoScene } from './scenes'
import { createPm7State, newScene, SCENES_MAX, type Filters, type Pm7State } from './state'

const run = (s: Pm7State, f: (d: Draft<Pm7State>) => void) => produce(s, f)

describe('scenes (OM p.312-317, p.338)', () => {
  it('a scene is small, and recall brings all of the mix back', () => {
    let s = run(createPm7State(), (d) => { d.channels[4].fader = -3; d.mixes[2].eq.bands[7].gain = 4; storeScene(d, 100, 'A') })
    expect(s.scenes[0].data.length).toBeLessThan(400)
    const { channels, mixes } = s
    s = run(s, (d) => { d.channels[4].fader = 0; d.channels[9].pan = 20; d.mixes[2].eq.bands[7].gain = 0; recallScene(d, 100) })
    expect(s.channels).toEqual(channels)
    expect(s.mixes).toEqual(mixes)
  })

  it('the menu bar marks an edited scene: not after a store or recall, nor for the layers of the surface', () => {
    let s = run(createPm7State(), (d) => { d.channels[4].fader = -3; storeScene(d, 100, 'A') })
    expect(sceneEdited(s)).toBe(false)
    s = run(s, (d) => { d.ui.bays[0].bank = 'mix'; d.selected = 'ch 9' })
    expect(sceneEdited(s)).toBe(false)
    s = run(s, (d) => { d.channels[4].fader = -4 })
    expect(sceneEdited(s)).toBe(true)
    expect(sceneEdited(run(s, (d) => { recallScene(d, 100) }))).toBe(false)
    expect(sceneEdited(run(createPm7State(), (d) => { d.channels[4].fader = -4 }))).toBe(false)
  })

  it('RECALL SAFE keeps a channel as it is; what belongs to the surface stays', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A') })
    s = run(s, (d) => { d.channels[0].fader = d.channels[1].fader = -9; d.channels[0].recallSafe = true; d.ui.bays[0].bank = 'mix'; d.monitor.dimLevel = -7; setOther('safe', d.safe, 32, true); recallScene(d, 100) })
    expect(s.channels[0].fader).toBe(-9)
    expect(s.channels[1].fader).toBeLessThan(-100)
    expect([s.monitor.dimLevel, s.ui.bays[0].bank]).toEqual([-7, 'mix'])
    // FADER BANK SELECT is part of a scene (OM p.325)
    s = run(s, (d) => { setOther('safe', d.safe, 32, false); recallScene(d, 100) })
    expect(s.ui.bays[0].bank).toBe('in1')
  })

  it('RECALL SAFE on some parameters keeps only those', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A') })
    s = run(s, (d) => {
      d.channels[0].recallSafe = d.mixes[2].recallSafe = true
      setParams(d.safe, ['ch 1', 'mix 3'], ['fader', 'mix 5', 'patch'], false)
      Object.assign(d.channels[0], { fader: -3, pan: 9 }); d.channels[0].sends.level[4] = d.channels[0].sends.level[5] = -6
      d.patch.inputs[0] = d.patch.inputs[1] = 'OMNI 1'; d.patch.outputs[0] = d.patch.outputs[1] = 'mix 3'
      d.safe.rows = ''; setParams(d.safe, ['ch 1'], ['fader', 'mix 5'], false)
      recallScene(d, 100)
    })
    const c = s.channels[0]
    expect([c.fader, c.sends.level[4], c.sends.level[5], c.pan]).toEqual([-138, -138, -6, 9])
    // the safe strips keep their patch, the others take the scene's
    expect([s.patch.inputs[0], s.patch.inputs[1], s.patch.outputs[0]]).toEqual(['OMNI 1', '', 'mix 3'])
  })

  it('FOCUS recalls only what is chosen in that scene, and becomes the current setting', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A'); d.ui.sc.at = 100; const f = filterOf(d, 'focus') as Draft<Filters>; setStrips(d, 'focus', ['ch 2'], false); setParams(f, ['ch 1'], ['eq'], false); d.scenes[0].focusOn = true })
    s = run(s, (d) => { for (const i of [0, 1, 2]) { d.channels[i].fader = -4; d.channels[i].eq.bands[0].gain = 5 } recallScene(d, 100) })
    expect([0, 1, 2].map((i) => [s.channels[i].fader > -100, s.channels[i].eq.bands[0].gain])).toEqual([[false, 5], [true, 5], [false, 0]])
    expect(s.scene.set.focusOn).toBe(true)
    // turned off, the scene comes whole
    s = run(s, (d) => { d.scenes[0].focusOn = false; recallScene(d, 100) })
    expect([s.channels[1].fader, s.channels[0].eq.bands[0].gain]).toEqual([-138, 0])
  })

  it('FADE moves the chosen faders to the scene in its time; the same scene again jumps', () => {
    let s = run(createPm7State(), (d) => { d.channels[0].fader = d.channels[1].fader = 0; Object.assign(d.scene.set, { fadeOn: true, fade: 10, fadeTo: '1' + '0'.repeat(229) }); storeScene(d, 100, 'A'); d.channels[0].fader = d.channels[1].fader = -138 })
    s = run(s, (d) => { recallScene(d, 100, 1000) })
    expect(s.channels.slice(0, 2).map((c) => c.fader)).toEqual([-138, 0])
    s = run(s, (d) => stepFades(d, 6000))
    expect(s.channels[0].fader).toBeGreaterThan(-60)
    expect(s.channels[0].fader).toBeLessThan(-5)
    const half = s
    s = run(half, (d) => stepFades(d, 11_000))
    expect([s.channels[0].fader, s.ui.fading.list.length]).toEqual([0, 0])
    s = run(half, (d) => { recallScene(d, 100, 7000) })
    expect([s.channels[0].fader, s.ui.fading.list.length]).toEqual([0, 0])
  })

  it('DELETE leaves protected scenes, DUPLICATE and RENAME take a new number; UNDO of a delete', () => {
    let s = run(createPm7State(), (d) => { for (const n of [100, 200, 300]) storeScene(d, n, `S${n}`); d.scenes[1].protect = true; deleteScenes(d, [100, 200]) })
    expect(s.scenes.map((x) => x.num)).toEqual([200, 300])
    // several at once cannot be undone
    expect(s.scene.back).toBe('')
    s = run(s, (d) => { deleteScenes(d, [300]); listUndo(d) })
    expect(s.scenes.map((x) => x.num)).toEqual([200, 300])
    s = run(s, (d) => { duplicateScene(d, 200, 250, 'copy', 'c'); renameScene(d, 300, 400, 'new', '') })
    expect(s.scenes.map((x) => [x.num, x.title, x.protect])).toEqual([[200, 'S200', true], [250, 'copy', false], [400, 'new', false]])
    s = run(s, (d) => { duplicateScene(d, 250, 400, 'over', ''); listUndo(d) })
    expect(s.scenes.at(-1)!.title).toBe('new')
    expect(run(s, (d) => { renameScene(d, 200, 201, 'x', '') }).scenes[0].title).toBe('S200')
  })

  it('the list is sorted by a column, either way', () => {
    const s = run(createPm7State(), (d) => { d.scenes = [newScene(100, 'b'), newScene(200, 'a'), newScene(300, 'c')]; d.ui.sc.sort = 'title' })
    expect(scenesShown(s).map((x) => x.title).join('')).toBe('abc')
    expect(scenesShown(run(s, (d) => { d.ui.sc.down = true })).map((x) => x.title).join('')).toBe('cba')
  })

  it('GLOBAL PASTE writes the chosen parameters into stored scenes, but not into protected ones', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A'); storeScene(d, 200, 'B'); d.scenes[1].protect = true })
    s = run(s, (d) => {
      Object.assign(d.channels[0], { fader: -3, pan: 9 }); d.channels[1].fader = -3
      const f = d.ui.sc.paste; setStrips(d, 'paste', ['ch 1'], true); setParams(f, ['ch 1'], ['st'], false)
      expect(globalPaste(d, [100, 200])).toEqual([200])
      recallScene(d, 100)
    })
    expect([s.channels[0].fader, s.channels[0].pan, s.channels[1].fader]).toEqual([-3, 0, -138])
  })

  it('UNDO of a store over a scene gives the old one back', () => {
    let s = run(createPm7State(), (d) => { d.channels[0].fader = -5; storeScene(d, 100, 'A') })
    const first = s.scenes[0]
    s = run(s, (d) => { d.channels[0].fader = 5; storeScene(d, 100, 'B') })
    expect(s.scenes).toHaveLength(1)
    s = run(s, undoScene)
    expect(s.scenes[0]).toEqual(first)
  })

  it('a protected scene is not written over, and the list has an end', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A'); d.scenes[0].protect = true; storeScene(d, 100, 'B') })
    expect(s.scenes[0].title).toBe('A')
    s = run(s, (d) => { d.scenes = Array.from({ length: SCENES_MAX }, (_, i) => newScene(i + 1, '')); storeScene(d, 99_000, 'X') })
    expect(s.scenes).toHaveLength(SCENES_MAX)
  })

  it('PREVIEW recalls without touching the mix that sounds', () => {
    let s = run(createPm7State(), (d) => { d.channels[0].fader = -5; storeScene(d, 100, 'A'); d.channels[0].fader = 2 })
    const before = s.channels
    s = run(s, togglePreview)
    s = run(s, (d) => { recallScene(d, 100) })
    expect(s.channels[0].fader).toBe(-5)
    s = run(s, togglePreview)
    expect(s.channels).toEqual(before)
  })

  it('suggests the next free number, between two scenes a decimal one', () => {
    const at = (cur: number, nums: number[], sub = false) => {
      const s = createPm7State()
      s.scenes = nums.map((num) => newScene(num, ''))
      s.scene.cur = cur
      return suggestNumber(s, sub)
    }
    expect(at(0, [])).toBe(100)
    expect(at(100, [100])).toBe(200)
    expect(at(100, [100], true)).toBe(110)
    expect(at(100, [100, 200])).toBe(300)
    expect(at(100, [100, 110], true)).toBe(105)
  })
})

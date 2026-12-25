import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { recallScene, storeScene, suggestNumber, togglePreview, undoScene } from './scenes'
import { createPm7State, SCENES_MAX, type Pm7State } from './state'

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

  it('RECALL SAFE keeps a channel as it is; what belongs to the surface stays', () => {
    let s = run(createPm7State(), (d) => { storeScene(d, 100, 'A') })
    s = run(s, (d) => { d.channels[0].fader = d.channels[1].fader = -9; d.channels[0].recallSafe = true; d.ui.bays[0].bank = 'mix'; recallScene(d, 100) })
    expect(s.channels[0].fader).toBe(-9)
    expect(s.channels[1].fader).toBeLessThan(-100)
    expect(s.ui.bays[0].bank).toBe('mix')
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
    s = run(s, (d) => { d.scenes = Array.from({ length: SCENES_MAX }, (_, i) => ({ num: i + 1, title: '', comment: '', protect: false, data: '{}' })); storeScene(d, 99_000, 'X') })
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
      s.scenes = nums.map((num) => ({ num, title: '', comment: '', protect: false, data: '{}' }))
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

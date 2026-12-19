import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import {
  clearMix, deleteScene, duplicateScene, FOCUS_CATS, globalPaste, recallScene, sceneAt, setFocusCat, storeScene, undoRecall, updateScene,
} from './scenes'

const ed = (s: Dm7State, fn: (d: Dm7State) => void) => produce(s, fn)

describe('scene memory (RM p.73-90)', () => {
  it('store then recall brings the mix back', () => {
    let s = ed(createDm7State(), (d) => { d.channels[0].fader = -10; d.ui.scene = 5 })
    s = ed(s, (d) => storeScene(d, 5, 'Verse'))
    expect(sceneAt(s, 5)?.title).toBe('Verse')
    s = ed(s, (d) => { d.channels[0].fader = 3; d.mixes[2].mute = true })
    s = ed(s, (d) => recallScene(d, 5))
    expect(s.channels[0].fader).toBe(-10)
    expect(s.mixes[2].mute).toBe(false)
    expect(s.ui.sceneCur).toBe(5)
  })

  it('Recall Safe keeps a channel as it is', () => {
    let s = ed(createDm7State(), (d) => storeScene(d, 1, 'A'))
    s = ed(s, (d) => { d.channels[3].fader = 4; d.channels[4].fader = 4; d.safe.ch[3] = true })
    s = ed(s, (d) => recallScene(d, 1))
    expect(s.channels[3].fader).toBe(4)
    expect(s.channels[4].fader).not.toBe(4)
  })

  it('FOCUS recalls only the chosen categories', () => {
    let s = ed(createDm7State(), (d) => storeScene(d, 2, 'B'))
    s = ed(s, (d) => { d.channels[0].fader = 4; d.channels[0].eq.bands[0].gain = 6 })
    s = ed(s, (d) => {
      const sc = d.scenes.find((x) => x.no === 2)!
      sc.focus = true
      FOCUS_CATS.forEach((_, k) => setFocusCat(d, 2, k, false))
      setFocusCat(d, 2, FOCUS_CATS.indexOf('EQ'), true)
    })
    s = ed(s, (d) => recallScene(d, 2))
    expect(s.channels[0].eq.bands[0].gain).toBe(0)
    expect(s.channels[0].fader).toBe(4)
  })

  it('update, duplicate, delete, clear mix and recall undo', () => {
    let s = ed(createDm7State(), (d) => storeScene(d, 1, 'A'))
    s = ed(s, (d) => { d.channels[0].fader = -5; updateScene(d) })
    expect(sceneAt(s, 1)!.data.channels[0].fader).toBe(-5)
    s = ed(s, (d) => duplicateScene(d, 1))
    expect(sceneAt(s, 2)!.title).toBe('A')
    s = ed(s, (d) => deleteScene(d, 1))
    expect(sceneAt(s, 1)).toBeUndefined()
    s = ed(s, (d) => { d.channels[0].fader = 7; recallScene(d, 2) })
    expect(s.channels[0].fader).toBe(-5)
    s = ed(s, (d) => undoRecall(d))
    expect(s.channels[0].fader).toBe(7)
    s = ed(s, (d) => clearMix(d))
    expect(s.channels[0].fader).toBe(createDm7State().channels[0].fader)
  })

  it('Global Paste copies the selected channel category into the chosen scenes', () => {
    let s = ed(createDm7State(), (d) => { storeScene(d, 1, 'A'); storeScene(d, 2, 'B') })
    s = ed(s, (d) => { d.channels[2].eq.bands[1].gain = 5; globalPaste(d, 2, FOCUS_CATS.indexOf('EQ'), [1, 2]) })
    expect(sceneAt(s, 1)!.data.channels[2].eq.bands[1].gain).toBe(5)
    expect(sceneAt(s, 2)!.data.channels[2].eq.bands[1].gain).toBe(5)
  })

  it('scenes survive save and load; broken entries are dropped', () => {
    const s = ed(createDm7State(), (d) => storeScene(d, 7, 'X'))
    const back = parseDm7State(JSON.parse(JSON.stringify({ ...s, scenes: [...s.scenes, { no: 'bad' }] })))
    expect(back.scenes.map((x) => x.no)).toEqual([7])
    expect(back.scenes[0].data.channels).toHaveLength(120)
  })
})

describe('FADE TIME', () => {
  it('faders move from where they were to the scene over the fade', async () => {
    const { fadeFaders } = await import('./scenes')
    const from = [0, -138]
    const to = [-20, 0]
    let s = createDm7State()
    s = ed(s, (d) => fadeFaders(d, from, to, 0.5))
    expect(s.channels[0].fader).toBeCloseTo(-10, 1)
    expect(s.channels[1].fader).toBeGreaterThan(-138)
    s = ed(s, (d) => fadeFaders(d, from, to, 1))
    expect([s.channels[0].fader, s.channels[1].fader]).toEqual([-20, 0])
  })
})

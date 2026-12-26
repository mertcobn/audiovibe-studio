import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State, type Dm7State } from './state'
import {
  clearMix, deleteScene, duplicateScene, fadeStep, FOCUS_PARAMS, globalPaste, recallScene, sceneAt, takeRecallJob, storeScene, undoRecall, updateScene,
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
    s = ed(s, (d) => { d.channels[3].fader = 4; d.channels[4].fader = 4; d.safe.chOn[3] = true })
    s = ed(s, (d) => recallScene(d, 1))
    expect(s.channels[3].fader).toBe(4)
    expect(s.channels[4].fader).not.toBe(4)
  })

  const col = (p: string) => 1 << FOCUS_PARAMS.indexOf(p)
  it('FOCUS recalls the chosen parameters of the chosen channels', () => {
    let s = ed(createDm7State(), (d) => storeScene(d, 2, 'B'))
    s = ed(s, (d) => {
      for (const i of [0, 1, 2]) { d.channels[i].fader = 4; d.channels[i].eq.bands[0].gain = 6; d.channels[i].sends[13].level = -3; d.channels[i].sends[0].level = -3 }
      d.patch.inputs[0] = 'OMNI 9'
      d.stereo.fader = -7
      d.dcas[0].fader = -7
      const e = d.scenes[0]
      e.focus = true
      e.sel.ch[0] = col('EQ') | col('To MX13-24')
      e.sel.ch[1] = col('Fader')
      e.sel.chOn[2] = false
      e.sel.outOn = e.sel.outOn.map(() => false)
      e.sel.dca[0] = 0
    })
    s = ed(s, (d) => recallScene(d, 2))
    expect(s.channels[0]).toMatchObject({ fader: 4 })
    expect(s.channels[0].eq.bands[0].gain).toBe(0)
    expect([s.channels[0].sends[13].level, s.channels[0].sends[0].level]).toEqual([-138, -3])
    expect(s.patch.inputs[0]).toBe('OMNI 9')
    expect([s.channels[1].fader, s.channels[1].eq.bands[0].gain]).toEqual([-138, 6])
    expect([s.channels[2].fader, s.channels[2].eq.bands[0].gain]).toEqual([4, 6])
    expect([s.stereo.fader, s.dcas[0].fader]).toEqual([-7, -7])
  })
  it('a recall brings patch and racks back; Recall Safe keeps its rows and columns', () => {
    let s = ed(createDm7State(), (d) => storeScene(d, 1, 'A'))
    s = ed(s, (d) => {
      d.patch.inputs[0] = 'OMNI 9'
      d.rack.fx[0].on = false
      d.rack.fx[1].on = false
      d.safe.fx[1] = true
      for (const i of [3, 4]) { d.channels[i].fader = 1; d.channels[i].pan = 9 }
      d.safe.chOn[3] = true
      d.safe.ch[3] = col('Fader')
      d.dcas[2].fader = -9
      d.safe.dcaOn[2] = true
      recallScene(d, 1)
    })
    expect(s.patch.inputs[0]).toBe('')
    expect([s.rack.fx[0].on, s.rack.fx[1].on]).toEqual([true, false])
    expect([s.channels[3].fader, s.channels[3].pan, s.channels[4].fader]).toEqual([1, 0, -138])
    expect(s.dcas[2].fader).toBe(-9)
  })
  it('scenes and Recall Safe of older projects keep their categories, and leave the patch alone', () => {
    const s = ed(createDm7State(), (d) => storeScene(d, 1, 'A'))
    const old = JSON.parse(JSON.stringify(s))
    const e = old.scenes[0]
    delete e.sel
    for (const k of ['patch', 'rack', 'bus', 'layer']) delete e.data[k]
    e.focus = true
    e.focusCats = [true, false, true, true, true, true, true, false]
    old.safe = { ch: [true], mix: [false, true] }
    let b = parseDm7State(old)
    expect([b.safe.chOn[0], b.safe.chOn[1], b.safe.outOn[0], b.safe.outOn[1]]).toEqual([true, false, false, true])
    b = ed(b, (d) => { d.patch.inputs[1] = 'OMNI 9'; d.channels[1].eq.bands[0].gain = 6; d.channels[1].fader = 3; d.mixes[0].fader = -4; recallScene(d, 1) })
    expect([b.patch.inputs[1], b.channels[1].eq.bands[0].gain, b.channels[1].fader, b.mixes[0].fader]).toEqual(['OMNI 9', 6, -138, -4])
  })
  it('PLAYBACK LINK hands the song and its offset to the recall', () => {
    let s = ed(createDm7State(), (d) => { storeScene(d, 1, 'A'); Object.assign(d.scenes[0], { play: true, song: '/YPE/SONGS/a.wav', offset: 1.5 }) })
    s = ed(s, (d) => recallScene(d, 1))
    expect(takeRecallJob()!.song).toEqual({ file: '/YPE/SONGS/a.wav', offset: 1.5 })
    expect(takeRecallJob()).toBeNull()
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
    s = ed(s, (d) => { d.channels[2].eq.bands[1].gain = 5; globalPaste(d, 2, [FOCUS_PARAMS.indexOf('EQ')], [1, 2]) })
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
  it('chosen faders move from where they were to the scene over the fade', () => {
    let s = ed(createDm7State(), (d) => { d.channels[0].fader = -20; d.channels[1].fader = 0; storeScene(d, 1, 'A') })
    s = ed(s, (d) => {
      Object.assign(d.scenes[0], { fadeOn: true, fade: 10 })
      d.scenes[0].fader.ch[2] = false
      d.channels[0].fader = 0
      d.channels[1].fader = -138
      d.channels[2].fader = 5
      recallScene(d, 1)
    })
    const { fade } = takeRecallJob()!
    expect([s.channels[0].fader, s.channels[1].fader, s.channels[2].fader]).toEqual([0, -138, -138])
    s = ed(s, (d) => { expect(fadeStep(d, fade, 5)).toBe(false) })
    expect([s.channels[0].fader, s.channels[1].fader]).toEqual([-10, -30])
    s = ed(s, (d) => { expect(fadeStep(d, fade, 10)).toBe(true) })
    expect([s.channels[0].fader, s.channels[1].fader]).toEqual([-20, 0])
  })
  it('Individual: own time, start offset and Pan', () => {
    let s = ed(createDm7State(), (d) => { d.channels[0].pan = 60; d.channels[0].fader = 0; d.dcas[0].fader = -40; storeScene(d, 1, 'A') })
    s = ed(s, (d) => {
      Object.assign(d.scenes[0], { fadeOn: true, fade: 1 })
      const f = d.scenes[0].fader
      f.ind = true
      f.fader[0] = false
      f.pan[0] = true
      f.chTime[0] = 4
      f.chOffset[0] = 2
      f.dcaTime[0] = 4
      Object.assign(d.channels[0], { pan: 0, fader: -30 })
      d.dcas[0].fader = 0
      recallScene(d, 1)
    })
    const { fade } = takeRecallJob()!
    expect(s.channels[0]).toMatchObject({ pan: 0, fader: 0 })
    s = ed(s, (d) => { fadeStep(d, fade, 4) })
    expect([s.channels[0].pan, s.dcas[0].fader]).toEqual([30, -40])
  })
})

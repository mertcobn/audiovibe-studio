import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createX32State, parseX32State, type X32State } from './state'
import { recallScene, saveScene, saveSnippet, undoRecall } from './scenes'
import { addCue, cueNumber, deleteCue, onCueMidi, recallCue, stepShow } from './cues'

const fader = (s: X32State, k: number, v: number) => produce(s, (d) => void (d.strips[k].fader = v))
const show = () => {
  let s = saveScene(fader(createX32State(), 0, -5), 1, 'A')
  s = saveScene(fader(s, 0, -10), 2, 'B')
  // a snippet of ch 2's fader only
  s = produce(fader(s, 1, -20), (d) => { d.snipFilter.params[6] = true; d.snipFilter.chans[1] = true })
  s = saveSnippet(s, 4)
  return fader(fader(s, 0, 0), 1, 0)
}

describe('cue list (UM 7.13.1)', () => {
  it('a new cue follows the last one; a subset goes under the picked cue', () => {
    let s = addCue(addCue(createX32State(), 0), 0)
    expect(s.cues.map((c) => cueNumber(c.num))).toEqual(['1.0.0', '2.0.0'])
    s = produce(s, (d) => void (d.ui.cue = 0))
    s = addCue(s, 1)
    expect(s.cues.map((c) => cueNumber(c.num))).toEqual(['1.0.0', '1.1.0', '2.0.0'])
    expect(s.ui.cue).toBe(1)
    s = addCue(s, 2)
    expect(s.cues.map((c) => cueNumber(c.num))).toEqual(['1.0.0', '1.1.0', '1.1.1', '2.0.0'])
    expect(s.setup.showControl).toBe('Cues')
  })

  it('nine subsets are the most a level holds', () => {
    let s = addCue(createX32State(), 0)
    for (let i = 0; i < 12; i++) s = addCue(produce(s, (d) => void (d.ui.cue = 0)), 1)
    expect(s.cues).toHaveLength(10)
  })

  it('GO loads the cue\'s scene, then its snippet; UNDO goes back before both', () => {
    let s = addCue(show(), 0)
    s = produce(s, (d) => void Object.assign(d.cues[0], { scene: 1, bit: 4 }))
    const r = recallCue(s, 0)
    expect([r.strips[0].fader, r.strips[1].fader, r.ui.cueLoaded, r.ui.sceneLoaded]).toEqual([-5, -20, 0, 1])
    expect(r.cues).toHaveLength(1)
    const u = undoRecall(r)
    expect([u.strips[0].fader, u.strips[1].fader]).toEqual([0, 0])
  })

  it('sends its MIDI once on every GO, also with no scene in it', () => {
    let s = addCue(show(), 0)
    s = produce(s, (d) => void (d.cues[0].midi = { type: 3, ch: 2, p1: 60, p2: 100 }))
    const sent: unknown[] = []
    const off = onCueMidi((m) => sent.push(m))
    s = recallCue(recallCue(s, 0), 0)
    off()
    recallCue(s, 0)
    expect(sent).toEqual([{ type: 3, ch: 2, p1: 60, p2: 100 }, { type: 3, ch: 2, p1: 60, p2: 100 }])
  })

  it('PREV and NEXT walk the list Show Control names, over skipped entries', () => {
    let s = addCue(addCue(addCue(createX32State(), 0), 0), 0)
    s = produce(s, (d) => { d.ui.cue = 0; d.cues[1].skip = true })
    expect(stepShow(s, 1).ui.cue).toBe(2)
    expect(stepShow(stepShow(s, 1), -1).ui.cue).toBe(0)
    expect(stepShow(s, -1).ui.cue).toBe(0)
    const t = produce(s, (d) => { d.setup.showControl = 'Scenes'; d.ui.scene = 3; d.sceneSkip[4] = true })
    expect(stepShow(t, 1).ui.scene).toBe(5)
    const u = produce(t, (d) => { d.setup.showControl = 'Snippets'; d.ui.snip = 3 })
    expect(stepShow(u, 1).ui.snip).toBe(4)
  })

  it('Scene Advance picks the next cue', () => {
    const s = produce(addCue(addCue(createX32State(), 0), 0), (d) => { d.ui.cue = 0; d.setup.prefs[4] = true })
    expect(recallCue(s, 0).ui.cue).toBe(1)
  })

  it('deleting keeps the loaded cue pointed at', () => {
    let s = addCue(addCue(createX32State(), 0), 0)
    s = produce(s, (d) => void (d.ui.cueLoaded = 1))
    s = deleteCue(s, 0)
    expect([s.cues.length, s.ui.cueLoaded, s.ui.cue]).toEqual([1, 0, 0])
    expect(deleteCue(s, 0).ui.cueLoaded).toBe(-1)
  })

  it('cues survive a save, broken ones are repaired, and a scene recall leaves the list and the console\'s own settings alone', () => {
    let s = addCue(saveScene(createX32State(), 1, 'A'), 0)
    s = produce(s, (d) => { d.cues[0].name = 'Song 1'; d.setup.remote.midi[4] = true; d.setup.led = 20 })
    const back = parseX32State(JSON.parse(JSON.stringify(s)))
    expect(back.cues).toEqual(s.cues)
    const r = recallScene(back, 1)
    expect([r.cues.length, r.setup.remote.midi[4], r.setup.led, r.setup.showControl]).toEqual([1, true, 20, 'Cues'])
    const bad = parseX32State({ ...JSON.parse(JSON.stringify(s)), cues: [{ num: 'x' }, null, { num: 300, scene: 999, midi: 5 }] })
    expect(bad.cues).toEqual([{ num: 300, name: '', skip: false, scene: -1, bit: -1, midi: { type: 0, ch: 1, p1: 0, p2: 0 } }])
  })
})

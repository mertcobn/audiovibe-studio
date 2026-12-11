import { describe, expect, it } from 'vitest'
import { createX32State, parseX32State } from './state'
import { canUndo, deleteScene, loadPreset, recallScene, saveScene, undoRecall } from './scenes'
import { produce } from 'immer'
import { savePreset } from './scenes'

describe('scenes', () => {
  it('saves the mix and recalls it, keeping the pages; UNDO goes back', () => {
    let s = createX32State()
    s = produce(s, (d) => void (d.strips[0].fader = -5))
    s = saveScene(s, 3, 'Soundcheck')
    expect(s.scenes[3]?.name).toBe('Soundcheck')
    s = produce(s, (d) => {
      d.strips[0].fader = 0
      d.ui.page = 'scenes'
    })
    s = recallScene(s, 3)
    expect(s.strips[0].fader).toBe(-5)
    expect(s.ui.page).toBe('scenes')
    expect(s.ui.sceneLoaded).toBe(3)
    expect(s.scenes[3]?.name).toBe('Soundcheck')
    expect(canUndo()).toBe(true)
    s = undoRecall(s)
    expect(s.strips[0].fader).toBe(0)
  })

  it('an empty place recalls nothing; delete empties it', () => {
    const s = createX32State()
    expect(recallScene(s, 5)).toBe(s)
    const t = deleteScene(saveScene(s, 5, 'x'), 5)
    expect(t.scenes[5]).toBeNull()
  })

  it('scenes survive a save and a broken scene repairs', () => {
    const s = saveScene(createX32State(), 0, 'A')
    const back = parseX32State(JSON.parse(JSON.stringify(s)))
    expect(back.scenes[0]?.name).toBe('A')
    const broken = { ...back, scenes: [{ name: 'B', snap: { strips: 'nope' } }] }
    const r = recallScene(parseX32State(broken), 0)
    expect(r.strips).toHaveLength(48)
  })
})

describe('library', () => {
  it('a preset carries EQ and dynamics, not fader or input', () => {
    let s = produce(createX32State(), (d) => {
      d.strips[0].eq.bands[1].gain = 6
      d.strips[0].dyn.on = true
      d.strips[0].fader = -3
      d.strips[4].fader = -20
    })
    s = produce(s, (d) => savePreset(d, 2, 'ch1'))
    s = loadPreset(s, 2, 'ch5')
    expect(s.strips[4].eq.bands[1].gain).toBe(6)
    expect(s.strips[4].dyn.on).toBe(true)
    expect(s.strips[4].fader).toBe(-20)
    expect(s.strips[4].source).toBe('IN5')
  })
})

import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createDm7State } from './state'
import { dawAll, dawKey, dawOf, pressDcaDaw, shiftDaw } from './dawRemote'

describe('DM7 DAW REMOTE (RM p.209-213)', () => {
  it('[DCA/DAW] goes to DCA, pressed again shows DAW 1-12 (left) or 13-24 (centre); bank shift moves both bays', () => {
    let s = createDm7State()
    s = produce(s, (d) => pressDcaDaw(d, 0))
    expect([s.ui.bank, dawOf(s, 0)]).toEqual([2, -1])
    s = produce(s, (d) => { pressDcaDaw(d, 0); pressDcaDaw(d, 1); pressDcaDaw(d, 1) })
    expect([dawOf(s, 0), dawOf(s, 1)]).toEqual([0, 12])
    s = produce(s, (d) => shiftDaw(d, 12))
    expect([dawOf(s, 0), dawOf(s, 1)]).toEqual([12, 24])
    s = produce(s, (d) => shiftDaw(d, 99))
    expect(dawOf(s, 1)).toBe(52)
  })

  it('All buttons and transport', () => {
    let s = createDm7State()
    s = produce(s, (d) => { d.daw.tracks[3].mute = true; dawAll(d, 'unmute'); dawAll(d, 'rec'); dawKey(d, 'rec'); dawKey(d, 'next') })
    expect(s.daw.tracks[3].mute).toBe(false)
    expect(s.daw.tracks.every((t) => t.rec)).toBe(true)
    expect([s.daw.play, s.daw.rec, s.daw.pos]).toEqual([true, true, 10])
    s = produce(s, (d) => dawKey(d, 'stop'))
    expect([s.daw.play, s.daw.rec]).toEqual([false, false])
  })
})

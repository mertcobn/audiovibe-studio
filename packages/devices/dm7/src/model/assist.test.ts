import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createDm7State } from './state'
import { applyComp, applyFader, compProposal, cycleFaderGroup, faderProposals } from './assist'

describe('DM7 Comp and Fader Assist (RM p.405-408)', () => {
  it('Comp Assist sets Dyn2 6 dB under the input level and turns it on', () => {
    expect(compProposal(-Infinity)).toBeNull()
    const s = produce(createDm7State(), (d) => { d.assist.comp[2] = true; applyComp(d, [0, 0, -20]) })
    expect(s.channels[2].dyn2).toMatchObject({ on: true, threshold: -26, ratio: 4 })
    expect(s.channels[0].dyn2.on).toBe(false)
  })

  it('Fader Assist brings a group to its average level after the fader', () => {
    let s = produce(createDm7State(), (d) => { cycleFaderGroup(d, 0); cycleFaderGroup(d, 1); d.channels[0].fader = 0; d.channels[1].fader = 0 })
    expect(s.assist.fader.slice(0, 2)).toEqual([1, 1])
    const levels = [-10, -30]
    expect(faderProposals(s, levels).slice(0, 3)).toEqual([-10, 10, null])
    s = produce(s, (d) => { applyFader(d, levels) })
    expect([s.channels[0].fader, s.channels[1].fader]).toEqual([-10, 10])
  })
})

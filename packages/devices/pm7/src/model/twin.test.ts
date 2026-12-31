import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { offlineRacks, rackModel } from './twin'

const run = (s: Pm7State, ...btns: string[]) => produce(s, (d) => { for (const b of btns) pressButton(d, b) })
const config = () => produce(createPm7State(), (d) => { d.ui.popup = 'setup/config' })

describe('PM7 TWINLANe I/O SELECT (OM p.124)', () => {
  it('an empty M3 opens I/O SELECT; RPio622 and OK set it offline, BLANK takes it off', () => {
    let s = run(config(), 'tw-sel|3')
    expect(s.ui.sub).toBe('tw-sel|3')
    s = run(s, 'tw-pick|1', 'tw-ok|')
    expect(s.offRacks).toEqual([3])
    expect(s.ui.sub).toBe('')
    expect(offlineRacks(s)).toEqual([3])
    s = run(s, 'tw-sel|3')
    expect(s.ui.dt.pick).toBe(1)
    s = run(s, 'tw-pick|0', 'tw-ok|')
    expect(s.offRacks).toEqual([])
  })
  it('an RPio222 can be set too, and is kept', () => {
    const s = run(config(), 'tw-sel|3', 'tw-pick|2', 'tw-ok|')
    expect([rackModel(s, 3), rackModel(s, 4)]).toEqual(['RPio222', 'BLANK'])
    expect(rackModel(parsePm7State(JSON.parse(JSON.stringify(s))), 3)).toBe('RPio222')
    expect(rackModel(run(s, 'tw-sel|3', 'tw-pick|1', 'tw-ok|'), 3)).toBe('RPio622')
  })
  it('CANCEL keeps it as it was; a rack of the network in that place is drawn instead', () => {
    let s = run(config(), 'tw-sel|2', 'tw-pick|1', 'close|')
    expect(s.offRacks).toEqual([])
    s = run(s, 'tw-sel|2', 'tw-pick|1', 'tw-ok|')
    s = { ...s, racks: [{ unit: 2, psuA: true, psuB: true, v48: false }] }
    expect(offlineRacks(s)).toEqual([])
  })
  it('is kept with the console and repaired', () => {
    const s = run(config(), 'tw-sel|5', 'tw-pick|1', 'tw-ok|')
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).offRacks).toEqual([5])
    expect(parsePm7State({ ...JSON.parse(JSON.stringify(s)), offRacks: [9, 'x', 5, 5] }).offRacks).toEqual([5])
  })
})

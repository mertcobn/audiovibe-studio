import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { pressButton } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { cardIns, offlineRacks, offUses, rackModel } from './twin'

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

describe('PM7 CARD SELECT of a rack set offline (OM p.125-127)', () => {
  const rack = (model = 1) => run(config(), 'tw-sel|2', `tw-pick|${model}`, 'tw-ok|', 'page|setup/io/M2')
  it('RY, MY and HY cards are chosen with OK, left alone with CANCEL, taken out with BLANK', () => {
    let s = run(rack(), 'cs-sel|V2:RY1', 'cs-pick|RY16-ML-SILK', 'cs-ok|', 'cs-sel|V2:MY1', 'cs-page|1', 'cs-page|0', 'cs-pick|MY16-AE', 'cs-ok|', 'cs-sel|V2:HY2', 'cs-pick|HY144-D', 'cs-ok|')
    expect(s.offCards).toEqual({ 'V2:RY1': 'RY16-ML-SILK', 'V2:MY1': 'MY16-AE', 'V2:HY2': 'HY144-D' })
    expect(s.ui).toMatchObject({ sub: '', popup: 'setup/io/M2' })
    s = run(s, 'cs-sel|V2:RY1', 'cs-pick|RY16-DA', 'close|')
    expect(s.offCards['V2:RY1']).toBe('RY16-ML-SILK')
    s = run(s, 'cs-sel|V2:RY1', 'cs-pick|BLANK', 'cs-ok|')
    expect(s.offCards['V2:RY1']).toBeUndefined()
  })
  it('a card of another slot kind is not taken', () => {
    expect(run(rack(), 'cs-sel|V2:RY1', 'cs-pick|MY16-AE', 'cs-ok|').offCards).toEqual({})
  })
  it('channels are off TWINLANe until put on and applied; a real rack at M2 is not touched by it', () => {
    let s = run(rack(), 'cs-sel|V2:RY1', 'cs-pick|RY16-AE', 'cs-ok|')
    expect(offUses(s, 2)).toBe(0)
    s = run(s, 'io|twin|V2:RY1', 'io|apply')
    expect(offUses(s, 2)).toBe(16)
    expect(s.io.twin['M2:RY1']).toBeUndefined()
    s = run(s, 'cs-sel|V2:RY1', 'cs-pick|RY16-DA', 'cs-ok|')
    expect(offUses(s, 2)).toBe(0)
    expect(['RY16-DA', 'MY4-DA', 'MY8-DA96', 'MY8-ADDA96', 'MY4-AD', 'MY16-CII', 'HY144-D', 'BLANK'].map(cardIns)).toEqual([0, 0, 0, 8, 4, 16, 0, 0])
  })
  it('an RPio222 keeps two RY slots; a rack taken off takes its cards and closes its window', () => {
    let s = run(rack(), 'cs-sel|V2:RY2', 'cs-pick|RY16-AE', 'cs-ok|', 'cs-sel|V2:RY3', 'cs-pick|RY16-DA', 'cs-ok|', 'tw-sel|2', 'tw-pick|2', 'tw-ok|')
    expect(s.offCards).toEqual({ 'V2:RY2': 'RY16-AE' })
    s = run(s, 'tw-sel|2', 'tw-pick|0', 'tw-ok|')
    expect(s.offCards).toEqual({})
    expect(s.ui.popup).toBe('setup/config')
  })
  it('the cards are kept with the console and repaired', () => {
    const s = run(rack(), 'cs-sel|V2:RY1', 'cs-pick|RY16-AE', 'cs-ok|', 'cs-sel|CS1:MY2', 'cs-pick|MY8-LAKE', 'cs-ok|')
    const raw = JSON.parse(JSON.stringify(s))
    expect(parsePm7State(raw).offCards).toEqual({ 'V2:RY1': 'RY16-AE', 'CS1:MY2': 'MY8-LAKE' })
    expect(parsePm7State({ ...raw, offCards: { ...raw.offCards, 'V3:RY1': 'RY16-AE', 'V2:RY2': 'X', 'V2:HY2': 7 } }).offCards).toEqual({ 'V2:RY1': 'RY16-AE', 'CS1:MY2': 'MY8-LAKE' })
  })
})

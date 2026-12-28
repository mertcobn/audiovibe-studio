import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { STRIP_STRIDE } from '../audio/protocol'
import { stateGains } from './gains'
import { settle } from './links'
import { pressButton } from './panel'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const press = (s: Pm7State, ...ids: string[]) => ids.reduce((x, id) => produce(x, (d) => pressButton(d, id)), s)
const edit = (s: Pm7State, fn: (d: Pm7State) => void) => settle(s, produce(s, fn))

describe('input channel pairing (OM p.96-97) and GANG (OM p.195)', () => {
  it('the pair button opens CHANNEL PAIRING; LINK TO and OK pair even/odd neighbours; the button again defeats it', () => {
    let s = produce(createPm7State(), (d) => { d.selected = 'ch 2' })
    s = press(s, 'pair-open|c')
    expect(s.ui.popup).toBe('pair')
    s = press(s, 'pair-to|2', 'ok')
    expect([s.buses.chMate[1], s.buses.chMate[2]]).toEqual([2, 1])
    s = press(s, 'pair-open|c')
    expect([s.buses.chMate[1], s.buses.chMate[2]]).toEqual([-1, -1])
  })
  it('paired channels share their settings; GANG keeps the A.GAIN difference, off leaves each its own', () => {
    let s = produce(createPm7State(), (d) => { d.selected = 'ch 1' })
    s = press(s, 'pair-open|c', 'pair-to|1', 'ok')
    s = produce(s, (d) => { d.channels[1].gain = d.channels[0].gain + 6 })
    s = edit(s, (d) => { d.channels[0].gain += 3; d.channels[0].hpf.on = !d.channels[0].hpf.on })
    expect(s.channels[1].gain - s.channels[0].gain).toBe(6)
    expect(s.channels[1].hpf.on).toBe(s.channels[0].hpf.on)
    s = press(s, 'pair-gang|0')
    const before = s.channels[1].gain
    s = edit(s, (d) => { d.channels[0].gain += 3 })
    expect(s.channels[1].gain).toBe(before)
  })
  it('each side of a pair goes to its own side of STEREO', () => {
    let s = produce(createPm7State(), (d) => { d.selected = 'ch 1'; d.channels[0].toStereo = [true, false]; d.channels[0].fader = 0 })
    s = press(s, 'pair-open|c', 'pair-to|1', 'ok')
    const g = stateGains(s)
    expect(g.strips[0]).toBeGreaterThan(0)
    expect(g.strips[1]).toBe(0)
    expect(g.strips[STRIP_STRIDE]).toBe(0)
    expect(g.strips[STRIP_STRIDE + 1]).toBeGreaterThan(0)
  })
  it('a saved pair that does not hold both ways is dropped', () => {
    const raw = produce(createPm7State(), (d) => { d.buses.chMate[0] = 1 })
    expect(parsePm7State(JSON.parse(JSON.stringify(raw))).buses.chMate[0]).toBe(-1)
  })
})

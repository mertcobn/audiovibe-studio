import { describe, expect, it } from 'vitest'
import { createDm7State, parseDm7State } from './state'
import { mixGains } from './gains'
import { recallPreset, storePreset } from './chlib'
import { turnTt } from '../ui/screen/touch'
import { toggleGc } from './eq'

describe('channel settings of the SELECTED CHANNEL VIEW', () => {
  it('GC (RM p.254): the digital gain makes up for what A.Gain is turned after it was switched on', () => {
    const s = createDm7State()
    Object.assign(s.channels[0], { gain: 20, fader: 0, pan: -63 })
    const before = mixGains(s).strips[0].l
    toggleGc(s.channels[0])
    s.channels[0].gain = 26
    expect(mixGains(s).strips[0].l / before).toBeCloseTo(0.501, 2)
    toggleGc(s.channels[0])
    expect(mixGains(s).strips[0].l).toBeCloseTo(before)
  })
  it('Mute Safe (RM p.57): its mute group does not silence the channel', () => {
    const s = createDm7State()
    Object.assign(s.channels[0], { fader: 0 })
    s.channels[0].muteGroups[2] = true
    s.muteGroups[2] = true
    expect(mixGains(s).strips[0].l).toBe(0)
    s.channels[0].muteSafe = true
    expect(mixGains(s).strips[0].l).toBeGreaterThan(0)
  })
  it('LPF, EQ ATT, delay and the MATRIX sends turn with TOUCH AND TURN', () => {
    const s = createDm7State()
    const turn = (tt: string, n: number) => { s.ui.tt = tt; turnTt(s, n) }
    turn('f:channels.4.lpf.freq', -12)
    turn('f:channels.4.eq.att', -4)
    turn('f:channels.4.delay.ms', 30)
    turn('f:channels.4.mtx.2.level', 3)
    expect(s.channels[4]).toMatchObject({ lpf: { freq: 8000 }, eq: { att: -2 }, delay: { ms: 3 } })
    expect(s.channels[4].mtx[2].level).toBe(-58)
  })
  it('CH LIBRARY (RM p.268): a preset brings back EQ and dynamics, or only what its Focus names, and is saved with the console', () => {
    let s = createDm7State()
    s.channels[0].eq.bands[1].gain = 5
    s.channels[0].dyn2.threshold = -33
    storePreset(s, 0, 'Vox')
    s = parseDm7State(JSON.parse(JSON.stringify(s)))
    expect(s.chLib.map((p) => p.title)).toEqual(['Vox'])
    recallPreset(s, 0, 7)
    expect(s.channels[7].eq.bands[1].gain).toBe(5)
    expect(s.channels[7].dyn2.threshold).toBe(-33)
    s.chLib[0].focus = 'EQ'
    recallPreset(s, 0, 8)
    expect(s.channels[8].eq.bands[1].gain).toBe(5)
    expect(s.channels[8].dyn2.threshold).not.toBe(-33)
  })
})

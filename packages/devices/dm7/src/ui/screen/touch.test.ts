import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { mixGains } from '../../model/gains'
import { answer } from '../../model/confirm'
import { createDm7State, OFF_DB, type Dm7State } from '../../model/state'
import {
  bayStrips, eqResponse, fmtDb, fmtFreq, fmtPan, kbdOpen, kbdType, setTt, turnTt, udkLit, udkPress, UDK_BANKS,
} from './touch'

const edit = (s: Dm7State, fn: (d: Dm7State) => void) => produce(s, fn)

describe('screen number formats (as on the photo)', () => {
  it('dB, pan and frequency', () => {
    expect(fmtDb(0)).toBe('0.00')
    expect(fmtDb(-5.5)).toBe('-5.50')
    expect(fmtDb(OFF_DB)).toBe('-∞')
    expect(fmtPan(0)).toBe('C')
    expect(fmtPan(-12)).toBe('L12')
    expect(fmtPan(63)).toBe('R63')
    expect(fmtFreq(80)).toBe('80.0')
    expect(fmtFreq(125)).toBe('125')
    expect(fmtFreq(3550)).toBe('3.55k')
    expect(fmtFreq(16000)).toBe('16.0k')
  })
})

describe('bay strips follow FADER BANK and the layer', () => {
  it('IN shows the layer channels, OUT the mixes, DCA the DCAs', () => {
    let s = createDm7State()
    expect(bayStrips(s, 0).map((t) => t.id).slice(0, 2)).toEqual(['CH 1', 'CH 2'])
    expect(bayStrips(s, 1)[0]).toMatchObject({ kind: 'ch', n: 12, id: 'CH 13', name: 'ch13' })
    s = edit(s, (d) => { d.ui.bankC = 1 }) // each bay has its own FADER BANK
    expect(bayStrips(s, 1)[0]).toMatchObject({ kind: 'mix', n: 12, id: 'MIX 13' })
    expect(bayStrips(s, 0)[0]).toMatchObject({ kind: 'ch', n: 0 })
    s = edit(s, (d) => { d.ui.bank = 2 })
    expect(bayStrips(s, 0)[3]).toMatchObject({ kind: 'dca', n: 3, id: 'DCA 4' })
  })
  it('marks the selected channel', () => {
    const s = edit(createDm7State(), (d) => { d.ui.selected = 14 })
    expect(bayStrips(s, 1).findIndex((t) => t.selected)).toBe(2)
  })
})

describe('TOUCH AND TURN', () => {
  it('a touched field takes the knob: gain, pan, fader, HPF, EQ, dynamics, sends', () => {
    let s = createDm7State()
    s = edit(s, (d) => { setTt(d, 4, 'pan') })
    expect(s.ui.selected).toBe(4)
    s = edit(s, (d) => turnTt(d, -3))
    expect(s.channels[4].pan).toBe(-3)
    s = edit(s, (d) => { setTt(d, 4, 'gain'); turnTt(d, 10) })
    expect(s.channels[4].gain).toBe(4)
    s = edit(s, (d) => { setTt(d, 4, 'fader'); turnTt(d, 1) })
    expect(s.channels[4].fader).toBeGreaterThan(OFF_DB)
    s = edit(s, (d) => { setTt(d, 4, 'eq2g'); turnTt(d, 4) })
    expect(s.channels[4].eq.bands[2].gain).toBe(2)
    s = edit(s, (d) => { setTt(d, 4, 'eq0f'); turnTt(d, 12) })
    expect(s.channels[4].eq.bands[0].freq).toBeCloseTo(250, 0)
    s = edit(s, (d) => { setTt(d, 4, 'hpf'); turnTt(d, -12) })
    expect(s.channels[4].hpf.freq).toBeCloseTo(40, 0)
    s = edit(s, (d) => { setTt(d, 4, 'dyn2'); turnTt(d, -5) })
    expect(s.channels[4].dyn2.threshold).toBe(-25)
    s = edit(s, (d) => { setTt(d, 4, 'send4'); turnTt(d, 1) })
    expect(s.channels[4].sends[4].level).toBeGreaterThan(OFF_DB)
    s = edit(s, (d) => { setTt(d, 4, 'dgain'); turnTt(d, -6) })
    expect(s.channels[4].dgain).toBe(-3)
  })
  it('values stay in range', () => {
    const s = edit(createDm7State(), (d) => { setTt(d, 0, 'pan'); turnTt(d, 500) })
    expect(s.channels[0].pan).toBe(63)
  })
})

describe('D.Gain is heard', () => {
  it('scales the channel into STEREO', () => {
    const s = edit(createDm7State(), (d) => { d.channels[0].fader = 0; d.channels[0].dgain = -6 })
    expect(mixGains(s).strips[0].l).toBeCloseTo(mixGains(edit(s, (d) => { d.channels[0].dgain = 0 })).strips[0].l / 1.995, 2)
  })
})

describe('EQ curve', () => {
  it('a boosted band peaks at its frequency, flat elsewhere', () => {
    const s = edit(createDm7State(), (d) => { d.channels[0].eq.bands[1].gain = 6 })
    const c = s.channels[0]
    expect(eqResponse(c, 355)).toBeCloseTo(6, 0)
    expect(Math.abs(eqResponse(c, 20000))).toBeLessThan(0.5)
  })
  it('HPF cuts below its frequency when on, EQ off is flat', () => {
    let s = edit(createDm7State(), (d) => { d.channels[0].hpf.on = true; d.channels[0].hpf.freq = 100 })
    expect(eqResponse(s.channels[0], 25)).toBeLessThan(-20)
    s = edit(s, (d) => { d.channels[0].hpf.on = false; d.channels[0].eq.on = false; d.channels[0].eq.bands[0].gain = 9 })
    expect(eqResponse(s.channels[0], 125)).toBe(0)
  })
})

describe('USER DEFINED KEYS (utility screen)', () => {
  it('bank 2 is SENDS ON FADER MIX 1-12 as on the photo', () => {
    expect(UDK_BANKS[1][0]).toEqual(['SENDS ON', 'FADER', 'MIX 1', 'THIS BAY'])
    let s = edit(createDm7State(), (d) => udkPress(d, 1, 2))
    expect(s.ui.sof).toBe(2)
    expect(udkLit(s, 1, 2)).toBe(true)
    s = edit(s, (d) => udkPress(d, 1, 2))
    expect(s.ui.sof).toBe(-1)
  })
  it('bank 1 keys are MUTE GROUP 1-12', () => {
    const s = edit(createDm7State(), (d) => udkPress(d, 0, 0))
    expect(s.muteGroups[0]).toBe(true)
    expect(udkLit(s, 0, 0)).toBe(true)
  })
})

describe('name keyboard', () => {
  it('types a new name for the selected channel', () => {
    let s = edit(createDm7State(), (d) => { d.ui.selected = 2; kbdOpen(d) })
    expect(s.ui.kbd).toBe('ch 3')
    for (const k of ['BS', 'BS', 'BS', 'BS', 'K', 'i', 'c', 'k']) s = edit(s, (d) => kbdType(d, k))
    s = edit(s, (d) => kbdType(d, 'OK'))
    expect(s.channels[2].name).toBe('Kick')
    expect(s.ui.kbdOn).toBe(false)
  })
  it('cancel keeps the old name', () => {
    let s = edit(createDm7State(), (d) => { kbdOpen(d); kbdType(d, 'X'); kbdType(d, 'CANCEL') })
    expect(s.channels[0].name).toBe('ch 1')
    s = edit(s, (d) => kbdOpen(d))
    expect(s.ui.kbd).toBe('ch 1')
  })
})

describe('SCENE Store keyboard', () => {
  it('names and stores the selected scene number', () => {
    let s = edit(createDm7State(), (d) => { d.ui.scene = 3; kbdOpen(d, 'scene') })
    expect(s.ui.kbd).toBe('No Title')
    s = edit(s, (d) => { d.ui.kbd = 'Intro'; kbdType(d, 'OK'); answer(d, true) })
    expect(s.scenes.map((x) => [x.no, x.title])).toEqual([[3, 'Intro']])
    expect(s.channels[0].name).toBe('ch 1')
  })
})

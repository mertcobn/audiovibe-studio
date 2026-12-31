// MIDI (OM p.373-380), FADER START and scene GPI (p.327, p.385), outside time code (p.334).
import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { faderStarts, endPulses, gpiOfScene } from './gpo'
import { stepEvents, tcIn, tcLost, tcNow, tcText } from './events'
import { ccSent, echoes, midiWanted, onMidiSend, programFor, receive } from './midi'
import { recallScene, storeScene } from './scenes'
import { param } from './params'
import { createPm7State, parsePm7State, type Pm7State } from './state'
import { CC_TREE, isUdk } from './udkMenu'
import { gpoActive } from './system'
import { ltcBits, LtcReader, MtcReader } from './timeCode'
import { pressMenu } from './menus'

const edit = (s: Pm7State, ...f: ((d: Draft<Pm7State>) => unknown)[]) => f.reduce((x, g) => produce(x, (d) => { g(d) }), s)
const press = (s: Pm7State, ...ids: string[]) => edit(s, ...ids.map((id) => (d: Draft<Pm7State>) => pressMenu(d, id)))
const show = () => edit(createPm7State(), (d) => { storeScene(d, 100, 'a'); storeScene(d, 200, 'b'); d.scene.cur = 0; d.setup.pc = { '1|5': 200, '3|5': 100, '1|2': 200 }; Object.assign(d.setup.midi, { pcRx: true, pcTx: true, bankSel: false }) })

describe('PROGRAM CHANGE', () => {
  it('SINGLE: the Rx channel alone recalls the scene of its list', () => {
    const s = show()
    expect(edit(s, (d) => receive(d, [0xc0, 4])).scene.cur).toBe(200)
    expect(edit(s, (d) => receive(d, [0xc2, 4])).scene.cur).toBe(0)
    expect(edit(s, (d) => { d.setup.midi.pcRx = false; receive(d, [0xc0, 4]) }).scene.cur).toBe(0)
  })
  it('OMNI: every channel recalls from the list of the Rx channel; MULTI: each from its own', () => {
    const s = show()
    expect(edit(s, (d) => { d.setup.midi.omni = true; receive(d, [0xc2, 4]) }).scene.cur).toBe(200)
    expect(edit(s, (d) => { d.setup.midi.pcMode = 'MULTI'; receive(d, [0xc2, 4]) }).scene.cur).toBe(100)
  })
  it('BANK: the bank selected last, also for a program alone', () => {
    const s = edit(show(), (d) => { d.setup.midi.bankSel = true })
    const t = edit(s, (d) => receive(d, [0xb0, 0, 0]), (d) => receive(d, [0xb0, 32, 2]), (d) => receive(d, [0xc0, 4]))
    expect(t.scene.cur).toBe(100)
    expect(edit(t, (d) => { d.scene.cur = 0; receive(d, [0xc0, 4]) }).scene.cur).toBe(100)
  })
  it('a recall sends the lowest program of the scene; MULTI on each channel', () => {
    const s = edit(show(), (d) => { d.setup.pc['4|9'] = 200 })
    expect(programFor(s, 200)).toEqual([[0xc0, 1]])
    expect(programFor(edit(s, (d) => { d.setup.midi.bankSel = true }), 100)).toEqual([[0xb0, 0, 0], [0xb0, 32, 2], [0xc0, 4]])
    expect(programFor(edit(s, (d) => { d.setup.midi.pcMode = 'MULTI' }), 200)).toEqual([[0xc0, 1], [0xc3, 8]])
    const got: number[][] = []
    const off = onMidiSend((b) => got.push(b))
    edit(s, (d) => recallScene(d, 200))
    edit(s, (d) => { d.setup.midi.pcTx = false; recallScene(d, 200) })
    off()
    expect(got).toEqual([[0xc0, 1]])
  })
  it('its window gives a program a scene', () => {
    const s = press(edit(show(), (d) => { d.ui.popup = 'setup/pc'; d.ui.midi.no = 7 }), 'pc-open|', 'pc-type|SCENE', 'pc-pick|1', 'pc-ok|')
    expect(s.setup.pc['1|8']).toBe(200)
    expect(s.ui.sub).toBe('')
    expect(press(s, 'pc-open|', 'pc-type|NO ASSIGN', 'pc-ok|').setup.pc['1|8']).toBeUndefined()
    expect(press(s, 'pc-clear|', 'over-ok|').setup.pc).toEqual({})
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).setup.pc['1|8']).toBe(200)
  })
})

describe('CONTROL CHANGE', () => {
  const s = edit(createPm7State(), (d) => { Object.assign(d.setup.midi, { ccRx: true, ccTx: true }); d.setup.cc[1] = 'CH1|FADER H'; d.setup.cc[33] = 'CH1|FADER L'; d.setup.cc[2] = 'CH1|CH ON'; d.setup.cc[3] = 'MUTE MASTER|MUTE MASTER 1|ON' })
  it('moves the fader and the keys', () => {
    const a = edit(s, (d) => receive(d, [0xb0, 1, 127]), (d) => receive(d, [0xb0, 33, 127]), (d) => receive(d, [0xb0, 3, 127]), (d) => receive(d, [0xb0, 2, 0]))
    expect(a.channels[0].fader).toBe(10)
    expect(a.channels[0].on).toBe(false)
    expect(a.muteGroups[0]).toBe(true)
    expect(edit(s, (d) => receive(d, [0xb1, 1, 127]))).toBe(s)
  })
  it('sends what an edit changed, on the Tx channel', () => {
    const a = edit(s, (d) => { d.channels[0].on = !d.channels[0].on; d.setup.midi.txCh = 'CH3' })
    expect(ccSent({ ...s, setup: a.setup }, a)).toEqual([[0xb2, 2, a.channels[0].on ? 127 : 0]])
    expect(ccSent(s, s)).toEqual([])
    const b = edit(s, (d) => { d.channels[0].fader = 0 })
    const back = edit(s, (d) => { ccSent(s, b).forEach((m) => receive(d, m)) })
    expect(back.channels[0].fader).toBeCloseTo(0, 1)
  })
  it('moves the parameters of the Data List (p.43-44): sends, filters, EQ, dynamics, of buses too', () => {
    const cc = ['CH2|MIX SEND|MIX3|ON', 'CH2|MIX SEND|MIX3|LEVEL H', 'CH2|FILTER|HPF|ON', 'CH2|FILTER|LPF|FREQ', 'CH2|EQ|BAND2|GAIN', 'CH2|EQ|TYPE', 'CH2|DYNAMICS1|THRESHOLD', 'MIX1|MATRIX SEND|MATRIX2|LEVEL H', 'MIX1|EQ|BAND8|ON', 'STEREO A|DYNAMICS|ON', 'DCA3|ON', 'MATRIX4|FADER H', 'CH2|LCR|CSR']
    let t = edit(s, (d) => { cc.forEach((a, i) => { d.setup.cc[10 + i] = a }) })
    const set = (i: number, v: number) => { t = edit(t, (d) => receive(d, [0xb0, 10 + i, v])) }
    for (const a of cc) expect(isUdk(CC_TREE, a)).toBe(true)
    set(0, t.channels[1].sends.on[2] ? 0 : 127); expect(t.channels[1].sends.on[2]).toBe(!s.channels[1].sends.on[2])
    set(1, 127); expect(t.channels[1].sends.level[2]).toBe(10)
    set(2, 127); expect(t.channels[1].hpf.on).toBe(true)
    set(3, 0); expect(t.channels[1].lpf.freq).toBe(param(t, 'ch 2', 'lpf')!.at!(0))
    set(4, 127); expect(t.channels[1].eq.bands[1].gain).toBe(18)
    set(5, 127); expect(t.channels[1].eq.type).toBe('LEGACY')
    set(6, 0); expect(t.channels[1].dyn[0].threshold).toBe(param(t, 'ch 2', 'dyn1-threshold')!.at!(0))
    set(7, 127); expect(t.mixes[0].sends.level[1]).toBe(10)
    set(8, 0); expect(t.mixes[0].eq.bands[7].bypass).toBe(true)
    set(9, 127); expect(t.stereos[0].dyn[0].on).toBe(true)
    set(10, 0); expect(t.dcas[2].on).toBe(false)
    set(11, 127); expect(t.matrices[3].fader).toBe(10)
    set(12, 0); expect(t.channels[1].lcr.csr).toBe(0)
    // and each is sent when it moves
    expect(ccSent(t, edit(t, (d) => { d.channels[1].eq.bands[1].gain = -18 }))).toEqual([[0xb0, 14, 0]])
  })
  it('keeps the assignments saved with the older words', () => {
    const raw = JSON.parse(JSON.stringify(s)); raw.setup.cc[2] = 'CH1|CH ON|ON'; raw.setup.cc[3] = 'MUTE MASTER|MASTER 1|ON'; raw.setup.cc[4] = 'MATRIX 2|FADER H'
    expect(parsePm7State(raw).setup.cc.slice(2, 5)).toEqual(['CH1|CH ON', 'MUTE MASTER|MUTE MASTER 1|ON', 'MATRIX2|FADER H'])
  })
  it('ECHO sends on what came', () => {
    const t = edit(s, (d) => { d.setup.midi.ccEcho = true })
    expect([echoes(t, [0xb0, 9, 1]), echoes(t, [0xc0, 9]), echoes(t, [0xf1, 9])]).toEqual([true, false, false])
  })
  it('its window gives a number a parameter', () => {
    const t = press(edit(s, (d) => { d.ui.popup = 'setup/cc' }), 'udk|cc|0|5', 'udk-pick|0|1', 'udk-pick|1|2', 'udk-ok|')
    expect(t.setup.cc[5]).toBe('CH1|CH ON')
  })
  it('no port is asked for until the console uses MIDI', () => {
    expect(midiWanted(createPm7State())).toBe(false)
    expect(midiWanted(s)).toBe(true)
    expect(midiWanted(edit(createPm7State(), (d) => { d.events.source = 'MTC CONSOLE' }))).toBe(true)
  })
})

describe('GPI OUT', () => {
  const s = edit(createPm7State(), (d) => { d.channels[0].fader = -90; d.setup.gpi.out.fill(''); d.setup.fstart.up = -60; ['FADER START', 'FADER STOP', 'FADER TALLY'].forEach((mode, i) => { d.setup.fstart.mode[i] = mode; d.setup.fstart.on[i] = { 'ch 1': true } }) })
  const move = (x: Pm7State, db: number, now: number) => faderStarts(x, edit(x, (d) => { d.channels[0].fader = db }), now)
  const lit = (x: Pm7State) => [0, 1, 2].map((i) => gpoActive(x, i))
  it('FADER START and STOP last 250 ms, TALLY until the fader is down', () => {
    const up = move(s, -10, 1000)
    expect(lit(up)).toEqual([true, false, true])
    const later = edit(up, (d) => endPulses(d, 1251))
    expect(lit(later)).toEqual([false, false, true])
    expect(lit(move(later, -20, 1300))).toEqual([false, false, true])
    expect(lit(move(later, -1000, 1400))).toEqual([false, true, false])
  })
  it('a scene puts out its triggers and tallies', () => {
    const x = edit(s, (d) => { storeScene(d, 100, 'a'); Object.assign(d.scenes[0], { gpiOn: true, gpi: 'TY--------------' }); recallScene(d, 100, 5000) })
    expect(lit(x)).toEqual([true, true, false])
    expect(lit(edit(x, (d) => endPulses(d, 5250)))).toEqual([false, true, false])
    expect(gpiOfScene).toBeTypeOf('function')
  })
})

describe('time code from outside', () => {
  it('MTC quarter frames and full frames', () => {
    const r = new MtcReader()
    // 01:02:03:04 at 25 frames a second
    const v = [4, 0, 3, 0, 2, 0, 1, 2]
    const got = v.map((n, i) => r.feed([0xf1, (i << 4) | n])).filter(Boolean)
    expect(got).toEqual([{ parts: [1, 2, 3, 4], late: 1.75 }])
    expect(r.feed([0xf0, 0x7f, 0x7f, 1, 1, 0x21, 2, 3, 4, 0xf7])).toEqual({ parts: [1, 2, 3, 4], late: 0 })
    expect(r.feed([0x90, 1, 1])).toBeNull()
  })
  it.each([44100, 48000, 96000])('LTC at %i Hz', (fs) => {
    const r = new LtcReader(fs)
    const out: number[][] = []
    let level = 0.3
    const audio: number[] = []
    let due = 0
    for (let f = 0; f < 5; f++) for (const b of ltcBits([10, 20, 30, 5 + f])) for (const half of [0, 1]) {
      if (half === 0 || b) level = -level
      due += fs / 25 / 160
      while (audio.length < due) audio.push(level)
    }
    r.feed(Float32Array.from(audio), (p) => out.push(p))
    expect(out.slice(-2)).toEqual([[10, 20, 30, 7], [10, 20, 30, 8]])
  })
  it('runs the console: shown with the offset, events recalled, stopped when it is lost', () => {
    const s = edit(show(), (d) => { Object.assign(d.events, { source: 'MTC CONSOLE', rate: '25', offset: 25, mode: 'ENABLE', list: [{ trig: 'T80', what: 'SCENE|200' }] }) }, (d) => tcIn(d, [0, 0, 2, 0], 1000))
    expect(tcText(tcNow(s, 1000), '25')).toBe('00:00:03.00')
    const on = edit(s, (d) => stepEvents(d, 1100), (d) => stepEvents(d, 1240))
    expect(on.scene.cur).toBe(200)
    // code as expected changes nothing
    expect(edit(on, (d) => tcIn(d, [0, 0, 2, 10], 1400))).toBe(on)
    const off = edit(on, (d) => tcLost(d, 1400))
    expect(tcNow(off, 9000)).toBeCloseTo(85)
  })
})

import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { answer, askText, request } from './confirm'
import { toggleCueOut } from './cue'
import { mixGains } from './gains'
import { pickSendsBus, pressBank, pressHome } from './panel'
import { autoSelect, onState, pressOn, settle, turnField } from './pref'
import { sceneAt } from './scenes'
import { createDm7State, type Dm7State } from './state'

const ed = (fn: (d: Draft<Dm7State>) => void, s = createDm7State()) => {
  let n = produce(s, fn)
  n = produce(n, (d) => settle(s, d))
  return n
}

describe('confirmations (RM p.100)', () => {
  it('Update asks first; Cancel leaves the scene, OK updates it; off: at once', () => {
    let s = ed((d) => { d.pref.storeAsk = false; d.ui.scene = 1; request(d, 'store', 'A') })
    expect(sceneAt(s, 1)?.title).toBe('A')
    s = ed((d) => { d.channels[0].fader = 3; request(d, 'update') }, s)
    expect(sceneAt(s, 1)!.data.channels[0].fader).toBe(-138)
    expect(askText(s)).toMatch(/Update/)
    s = ed((d) => answer(d, false), s)
    expect([s.ui.ask, sceneAt(s, 1)!.data.channels[0].fader]).toEqual(['', -138])
    s = ed((d) => { request(d, 'update'); answer(d, true) }, s)
    expect(sceneAt(s, 1)!.data.channels[0].fader).toBe(3)
    // Recall is off as delivered
    s = ed((d) => { d.channels[0].fader = -9; request(d, 'recall') }, s)
    expect(s.channels[0].fader).toBe(3)
  })
  it('Patch Confirmation asks before an edit', () => {
    let s = ed((d) => { d.pref.patchAsk = true; request(d, 'patch', { b: false, row: 2, src: 'OMNI 9', seq: 2 }) })
    expect(s.patch.inputs[2]).toBe('')
    s = ed((d) => answer(d, true), s)
    expect(s.patch.inputs.slice(2, 5)).toEqual(['OMNI 9', 'OMNI 10', ''])
  })
})

describe('PREFERENCE switches', () => {
  it('Auto Channel Select follows [ON] and faders when on, for inputs and outputs apart', () => {
    const s = ed((d) => { autoSelect(d, 'ch 5'); d.pref.autoIn = true; autoSelect(d, 'ch 7'); autoSelect(d, 'mix 2') })
    expect(s.ui).toMatchObject({ selected: 6, selOut: '' })
    expect(ed((d) => { d.pref.autoOut = true; autoSelect(d, 'mix 2') }).ui.selOut).toBe('mix 2')
  })
  it('[FADER BANK] > [SEL] brings back what was selected in the bank, [FADER BANK] > [Meter] its meter page', () => {
    let s = ed((d) => { d.ui.selOut = 'mix 4' })
    s = ed((d) => { d.ui.selOut = ''; d.ui.selected = 3 }, s)
    s = ed((d) => { d.ui.screen = 'meter'; pressBank(d, 0, 1) }, s)
    expect(s.ui).toMatchObject({ selOut: 'mix 4', tab: 1 })
    s = ed((d) => pressBank(d, 0, 0), s)
    expect(s.ui).toMatchObject({ selOut: '', selected: 3, tab: 0 })
    s = ed((d) => { d.pref.bankSelOut = false; d.pref.bankMeter = false; pressBank(d, 0, 1) }, s)
    expect(s.ui).toMatchObject({ selOut: '', tab: 0 })
  })
  it('[ON] during SENDS ON FADER: Send or Channel', () => {
    let s = ed((d) => { d.ui.sof = 2; pressOn(d, 0) })
    expect([s.channels[0].sends[2].on, s.channels[0].mute]).toEqual([false, false])
    s = ed((d) => { d.pref.sofOn = 'Channel'; pressOn(d, 0) }, s)
    expect([s.channels[0].sends[2].on, s.channels[0].mute]).toEqual([false, true])
  })
  it('[ON] of a channel its mute group silences: Override lets it through until the group is off', () => {
    let s = ed((d) => { d.channels[0].fader = 0; d.channels[0].muteGroups[1] = true; d.muteGroups[1] = true })
    expect(mixGains(s).strips[0].l).toBe(0)
    s = ed((d) => pressOn(d, 0), s)
    expect([mixGains(s).strips[0].l > 0, s.channels[0].mute]).toEqual([true, false])
    s = ed((d) => { d.muteGroups[1] = false }, s)
    s = ed((d) => { d.muteGroups[1] = true }, s)
    expect(mixGains(s).strips[0].l).toBe(0)
    s = ed((d) => { d.pref.muteOn = 'Channel Off'; pressOn(d, 0) }, s)
    expect(s.channels[0].mute).toBe(true)
  })
  it('[SEND SEL] > [CUE], [CUE] > [SEL] and the HOME key', () => {
    let s = ed((d) => { d.ui.sof = 0; toggleCueOut(d, 'mix 1') })
    expect(s.ui.selOut).toBe('mix 1')
    s = ed((d) => pickSendsBus(d, 4), s)
    expect(s.ui.cueOut).toBe('mix 5')
    s = ed((d) => { d.pref.homeOver = false; d.ui.viewL = 'overview'; pressHome(d, 0); pressHome(d, 0) }, s)
    expect(s.ui.viewL).toBe('selected')
  })
})

describe('TOUCH AND TURN fields', () => {
  it('turns any field by its path, inside its range', () => {
    const s = ed((d) => {
      expect(turnField(d, 'f:monitor.osc.level2', -3)).toBe(true)
      turnField(d, 'f:channels.4.delay.ms', 5)
      turnField(d, 'f:setup.lights.panel', 4)
      turnField(d, 'f:monitor.cues.1.inTrim', 100)
      turnField(d, 'f:channels.0.sends.3.level', 2)
      turnField(d, 'f:channels.0.lpf.freq', -12)
      turnField(d, 'd:1.dyn2.ratio', 1)
    })
    expect(s.monitor.osc.level2).toBe(-23)
    expect(s.channels[4].delay.ms).toBeCloseTo(0.5)
    expect(s.setup.lights.panel).toBe(15)
    expect(s.monitor.cues[1].inTrim).toBe(20)
    expect(s.channels[0].sends[3].level).toBe(-59)
    expect(s.channels[0].lpf.freq).toBe(8000)
    expect(s.channels[1].dyn2.ratio).toBe(5)
    expect(ed((d) => { expect(turnField(d, 'gain', 1)).toBe(false) })).toBeTruthy()
  })
})

describe('[ON] key lamp (RM Using DCAs, Temporary Unmute Function During Mute)', () => {
  it('flashes while a mute group or a muted DCA silences an on channel; MUTE SAFE and Override light it; off is off', () => {
    let s = ed((d) => { d.channels[0].muteGroups[0] = true; d.muteGroups[0] = true })
    expect(onState(s, 0)).toBe('blink')
    s = ed((d) => { d.channels[0].muteSafe = true }, s)
    expect(onState(s, 0)).toBe('on')
    s = ed((d) => { d.channels[0].muteSafe = false; d.pref.muteOn = 'Override'; pressOn(d, 0) }, s)
    expect(onState(s, 0)).toBe('on')
    s = ed((d) => { d.channels[1].dca[0] = true; d.dcas[0].mute = true }, s)
    expect(onState(s, 1)).toBe('blink')
    s = ed((d) => { d.channels[1].mute = true }, s)
    expect(onState(s, 1)).toBe('off')
  })
})

describe('CUE and SOLO (RM Using the Cue Function, Using the Solo Function)', () => {
  it('switching Mix CUE and Last CUE clears every cue; SOLO ON asks first, off at once', async () => {
    const { setCueMode, toggleCueChannel, cuedCh } = await import('./cue')
    let s = ed((d) => { setCueMode(d, 'mix'); toggleCueChannel(d, 0); toggleCueChannel(d, 1) })
    expect(cuedCh(s, 0) && cuedCh(s, 1)).toBe(true)
    s = ed((d) => setCueMode(d, 'last'), s)
    expect(cuedCh(s, 0) || cuedCh(s, 1)).toBe(false)
    s = ed((d) => request(d, 'solo'), s)
    expect([s.monitor.solo, askText(s)]).toEqual([false, 'SOLO ON?'])
    s = ed((d) => answer(d, true), s)
    expect(s.monitor.solo).toBe(true)
  })
})

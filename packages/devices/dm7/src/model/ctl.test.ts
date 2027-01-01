import { produce, type Draft } from 'immer'
import { beforeEach, describe, expect, it } from 'vitest'
import { complete, choices, keyFn, knobFn, lcdLines, knobLines } from '../ui/ctl/fns'
import { pressPreview, pressStep, recall, recallNext, store } from '../ui/ctl/scene'
import { assignAt, createCtl } from './ctl'
import { mixGains } from './gains'
import { storeScene } from './scenes'
import { createDm7State, parseDm7State, type Dm7State } from './state'

let s: Dm7State
const press = (id: string) => { s = produce(s, (d) => keyFn(id)!.press(d)) }
const lit = (id: string) => keyFn(id)!.lit!(s)
const turn = (id: string, n: number) => { s = produce(s, (d) => knobFn(id)!(d, n)) }
beforeEach(() => { s = createDm7State() })

describe('DM7 Control: what its keys and knobs are assigned to', () => {
  it('factory as on the photo: every assignment is a known function', () => {
    const c = createCtl()
    for (const a of [...c.keys[3], ...c.ext, ...c.f]) expect(keyFn(a.fn), a.fn).toBeTruthy()
    for (const a of c.knobs) expect(knobFn(a.fn), a.fn).toBeTruthy()
    expect(lcdLines(c.keys[3][0])).toEqual(['MONITOR', 'MONITOR A', 'DEFINE 1'])
    expect(lcdLines(c.keys[3][4])).toEqual(['TALKBACK', 'ON', 'LATCH', 'GROUP 1'])
    expect(c.keys[3].slice(8).map(lcdLines)).toEqual(['PREV MARK', 'STOP', 'START', 'NEXT MARK'].map((t) => ['LIVE REC', 'TRANSPORT', t]))
    expect(c.ext.map(lcdLines)).toEqual([['BRIGHTNESS', 'BANK', 'A'], ['BRIGHTNESS', 'BANK', 'B'], ['PREV', '', '', 'DEC RECALL'], ['GO', '', '', 'INC RECALL']])
    expect(c.knobs.map((k) => knobLines(k)[0])).toEqual(['MiniLCD', 'ColorBar', 'Panel', 'Light'])
  })
  it('a saved project without it gets the factory one, and broken values are repaired', () => {
    const old = JSON.parse(JSON.stringify(s))
    delete old.ctl
    old.monitor.dim = true
    delete old.monitor.dimB
    expect(parseDm7State(old).ctl).toEqual(createCtl())
    expect(parseDm7State(old).monitor.dimB).toBe(true)
    const bad = JSON.parse(JSON.stringify(s))
    Object.assign(bad.ctl, { mode: 'x', bank: 9, faders: ['ch 500', 'dca 24'], jogTarget: 3 })
    expect(parseDm7State(bad).ctl).toMatchObject({ mode: 'Side Car', bank: 3, faders: ['', 'dca 24'], jogTarget: 'DAW' })
  })
  it('the assign window leads from Function to Parameters, and every path ends in a function', () => {
    expect(choices('keys', '')).toContain('Mute Group Control')
    expect(choices('keys', 'Monitor|Monitor A')).toContain('Speaker Select')
    for (const of of ['keys', 'knobs'] as const) for (const f of choices(of, '')) expect((of === 'keys' ? keyFn : knobFn)(complete(of, f)), f).toBeTruthy()
  })
  it('keys act on the console and light with it', () => {
    press('Monitor|Monitor A|Source Select|Define 3')
    expect([s.monitor.srcA, lit('Monitor|Monitor A|Source Select|Define 3'), lit('Monitor|Monitor A|Source Select|Define 1')]).toEqual([2, true, false])
    press('Talkback|On|Latch|Group 2')
    expect([s.ui.talkback, s.monitor.talkback.group]).toEqual([true, 1])
    press('Talkback|On|Latch|Group 3')
    expect([s.ui.talkback, s.monitor.talkback.group]).toEqual([true, 2])
    press('Talkback|On|Latch|Group 3')
    expect(s.ui.talkback).toBe(false)
    press('CH ON|Specific CH|MATRIX|2')
    expect([s.matrices[1].mute, lit('CH ON|Specific CH|MATRIX|2')]).toEqual([true, false])
    press('Mute Group Control|All Mute')
    expect(s.muteGroups.every(Boolean)).toBe(true)
    press('Live Rec|Transport|Start')
    expect([s.daw.play, lit('Live Rec|Transport|Start')]).toEqual([true, true])
    press('Fader Bank Select|This Bay|CH 25-36')
    expect([s.ui.layerC, s.ui.bankC, lit('Fader Bank Select|Bay C|CH 25-36')]).toEqual([2, 0, true])
    press('Sends On Fader|MX 5|With CUE')
    expect([s.ui.sof, s.ui.cueOut]).toEqual([4, 'mix 5'])
    press('Save File|Internal')
    expect(s.files.length).toBe(1)
  })
  it('Brightness Bank swaps the lights; in Remote the unit leaves the DM7 alone', () => {
    s = produce(s, (d) => { d.setup.lightsB.panel = 3 })
    press('Brightness|Bank Select|B')
    expect([s.setup.bank, s.setup.lights.panel]).toEqual(['B', 3])
    s = produce(s, (d) => { d.ctl.mode = 'Remote' })
    press('Brightness|Bank Select|A')
    expect(s.setup.bank).toBe('B')
    turn('Brightness|Panel', -2)
    expect([s.setup.lights.panel, s.ctl.lights.panel]).toEqual([3, 8])
  })
  it('knobs turn the channel they name without taking TOUCH AND TURN from the screen', () => {
    const { tt, selected } = s.ui
    turn('Input Gain|Analog Gain|CH 7', 5)
    turn('TO MT Level|MT 2|CH 3', 1)
    turn('DYN 1|Threshold|CH 4', -2)
    turn('Monitor|Monitor B|Fader', 3)
    const f = createDm7State()
    expect([s.channels[6].gain - f.channels[6].gain, s.channels[3].dyn1.threshold - f.channels[3].dyn1.threshold, s.monitor.levelB - f.monitor.levelB]).toEqual([5, -2, 3])
    expect(s.channels[2].mtx[1].level).not.toBe(f.channels[2].mtx[1].level)
    expect([s.ui.tt, s.ui.selected]).toEqual([tt, selected])
  })
})

describe('DM7 Control: SCENE MEMORY', () => {
  const edit = (fn: (d: Draft<Dm7State>) => void) => { s = produce(s, fn) }
  beforeEach(() => edit((d) => {
    d.pref.recallAsk = d.pref.storeAsk = d.pref.updateAsk = false
    d.channels[0].fader = -10; storeScene(d, 1, 'ONE')
    d.channels[0].fader = -20; storeScene(d, 4, 'FOUR')
    d.channels[0].fader = 0
  }))
  it('DEC / INC pick a scene, or recall it with With Recall', () => {
    edit((d) => pressStep(d, -1))
    expect([s.ui.scene, s.channels[0].fader]).toEqual([3, 0])
    edit((d) => { d.ui.scene = 4; d.ctl.decRecall = true; pressStep(d, -1) })
    expect([s.ui.scene, s.ui.sceneCur, s.channels[0].fader]).toEqual([1, 1, -10])
    edit((d) => recallNext(d, 1))
    expect(s.channels[0].fader).toBe(-20)
  })
  it('Side Car asks on the DM7, Remote works alone and leaves its selection', () => {
    edit((d) => { d.pref.recallAsk = true; d.ui.scene = 1; recall(d) })
    expect([s.ui.ask, s.channels[0].fader]).not.toEqual(['', -10])
    expect(s.channels[0].fader).toBe(0)
    edit((d) => { d.ui.ask = ''; d.ctl.mode = 'Remote'; d.ctl.scene = 4; recall(d) })
    expect([s.channels[0].fader, s.ui.scene, s.ui.ask]).toEqual([-20, 1, ''])
    edit((d) => { d.ctl.scene = 9; store(d) })
    expect(s.scenes.map((e) => e.no)).toEqual([1, 4, 9])
  })
  it('PREVIEW shows the scene and gives the mix back', () => {
    edit((d) => { d.ui.scene = 1; pressPreview(d) })
    expect([s.ui.preview, s.channels[0].fader]).toEqual([true, -10])
    edit((d) => pressStep(d, 1))
    expect(s.channels[0].fader).toBe(0) // scene 2 is empty: preview ends
    edit((d) => { d.ui.scene = 4; pressPreview(d); pressPreview(d) })
    expect([s.ui.preview, s.channels[0].fader]).toEqual([false, 0])
  })
})

describe('Speaker Select (RM p.228)', () => {
  it('MONITOR A plays on the chosen speaker only, ALT ports are its own', () => {
    s = produce(s, (d) => { d.patch.outputs[0] = 'monAL'; d.patch.outputs[1] = 'monAR'; d.patch.outputs[5] = 'mix3'; d.monitor.spk[0] = [4, 5, -1] })
    const out = () => mixGains(s).outputs.slice(0, 6)
    expect([out()[0], out()[1], out()[4], out()[5]]).toEqual(['monAL', 'monAR', 'off', 'off'])
    press('Monitor|Monitor A|Speaker Select|ALT1')
    expect([out()[0], out()[1], out()[4], out()[5]]).toEqual(['off', 'off', 'monAL', 'monAR'])
    press('Monitor|Monitor A|Speaker Select|ALT2')
    expect(out().filter((x) => x.startsWith('monA'))).toEqual([])
  })
  it('assignAt reaches every place', () => {
    expect([assignAt(s.ctl, ['keys', 3, 0]).fn, assignAt(s.ctl, ['ext', 2]).label]).toEqual(['Monitor|Monitor A|Source Select|Define 1', 'PREV'])
  })
})

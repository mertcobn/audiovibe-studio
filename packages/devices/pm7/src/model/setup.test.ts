import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { stateGains } from './gains'
import { holdKey, moveFader, pressButton, pressKey } from './panel'
import { param } from './params'
import { createPm7State, parsePm7State, MIXES, type Pm7State } from './state'
import { KEY_TREE, KNOB_TREE, isUdk, udkColumn } from './udkMenu'
import { udkLit, udkParam } from './udk'
import { laneIds } from './strips'
import { BUSES } from '../audio/protocol'

const run = (s: Pm7State, ...btns: string[]) => btns.reduce((x, b) => produce(x, (d) => pressButton(d, b)), s)
const key = (s: Pm7State, k: string, held: string[] = []) => produce(s, (d) => pressKey(d, k, { with: (x) => held.includes(x) }))
const start = (f?: (s: Pm7State) => void) => produce(createPm7State(), (d) => { f?.(d as Pm7State) })

describe('USER DEFINED', () => {
  it('a key is given its function in the window, and does it', () => {
    let s = run(createPm7State(), 'open|c|setup', 'page|setup/keys', 'udk|key|0|2')
    const at = (col: number, word: string) => { const list = udkColumn(KEY_TREE, s.ui.setup.pick.split('|').slice(0, col)); s = run(s, `udk-pick|${col}|${list.indexOf(word)}`) }
    at(0, 'CH ON'); at(1, 'SPECIFIC CH'); at(2, 'MIX 3')
    s = run(s, 'udk-ok|')
    expect(s.udk.keys[0][2]).toBe('CH ON|SPECIFIC CH|MIX 3')
    expect(s.ui.sub).toBe('')
    expect(udkLit(s, s.udk.keys[0][2])).toBe(true)
    s = key(s, 'udk-3')
    expect(s.mixes[2].on).toBe(false)
  })
  it('every function of a key does or remembers something', () => {
    const all: string[] = []
    const walk = (words: string[]) => {
      const list = words.length < 4 ? udkColumn(KEY_TREE, words) : []
      if (!list.length) all.push(words.join('|'))
      // the ends of long lists stand for them
      else for (const w of list.length > 12 ? [list[0], list.at(-1)!] : list) walk([...words, w])
    }
    walk([])
    const held = /^(SET BY SEL|SET DEFAULT|SET NOMINAL|OSCILLATOR\|SEL)/
    const two = /^(FADER BANK|PAGE CHANGE|CONSOLE)/
    const from = start((s) => { s.cue.on[0] = true; s.ui.bays[0].view = 'selected'; s.ui.bays[1].view = 'overview'; s.selected = 'ch 9'; s.scenes = [{ num: 100, title: 'a', comment: '', protect: false, data: '' }]; s.scene.sel = s.scene.cur = 200; s.scenes.push({ num: 200, title: 'b', comment: '', protect: false, data: '' }, { num: 300, title: 'c', comment: '', protect: false, data: '' }); s.monitor.source = [7, 7]; s.talk.group = 7; s.cue.outPoint[0] = 'AFL' })
    const dead = all.filter((a) => a !== 'NO ASSIGN' && !held.test(a)).filter((a) => {
      const s = produce(from, (d) => { d.udk.keys[0][0] = a })
      if (two.test(a)) return produce(s, (d) => holdKey(d, 'udk-1')) === s
      return key(s, 'udk-1') === s && !udkLit(s, a)
    })
    expect(dead).toEqual([])
  })
  it('every function of a knob turns a parameter', () => {
    const s = start((d) => { d.channels[0].dyn[0].type = 'EXPANDER'; d.channels[0].lcr.on = true; d.buses.stereo.fill(true) })
    const of = (words: string[]): string[] => { const list = words.length < 4 ? udkColumn(KNOB_TREE, words) : []; return list.length ? of([...words, list[0]]) : words }
    for (const fn of udkColumn(KNOB_TREE, []).slice(1)) for (const p of udkColumn(KNOB_TREE, [fn]).slice(0, 60)) {
      const a = of([fn, p]).join('|')
      expect(isUdk(KNOB_TREE, a)).toBe(true)
      // which ones a dynamics type has depends on the type; BAND5-8 are of the buses
      if (/^DYNAMICS . *\|(RANGE|FREQUENCY|HOLD|DECAY|Q)|BAND[5-8]/.test(a)) continue
      expect([a, !!udkParam(s, a)]).toEqual([a, true])
    }
  })
  it('SET BY SEL: [SEL] with the key held', () => {
    let s = start((d) => { d.udk.keys[0][3] = 'SET BY SEL|SET [PHASE]'; d.udk.keys[0][4] = 'OSCILLATOR|SEL CH ASSIGN' })
    s = key(s, 'sel-l-3', ['udk-4'])
    expect(s.channels[2].invert).toBe(true)
    expect(s.selected).toBe('ch 1')
    s = key(s, 'sel-l-2', ['udk-5'])
    s = run(s, 'chosen-clear|')
    s = produce(s, (d) => { d.osc.to = {} })
    expect(key(s, 'udk-5').osc.to).toEqual({ 'ch 2': true })
  })
  it('a page bookmarked comes back', () => {
    let s = start((d) => { d.udk.keys[0][0] = 'PAGE CHANGE|BOOKMARK|BAY C'; d.ui.popup = 'monitor/cue' })
    s = produce(s, (d) => holdKey(d, 'udk-1'))
    s = run(s, 'close', 'close')
    expect(s.ui.popup).toBe('')
    expect(key(s, 'udk-1').ui.popup).toBe('monitor/cue')
  })
  it('the strip encoders take another function', () => {
    let s = run(createPm7State(), 'open|c|setup', 'page|setup/knobs', 'udk|enc|0|1', 'udk-pick|0|2', 'udk-ok|')
    expect(s.ui.encoders[1]).toBe('DIGITAL GAIN')
    s = produce(s, (d) => { d.udk.keys[0][0] = 'ALTERNATE FUNCTION|LATCH' })
    s = key(s, 'udk-1')
    expect(s.ui.alt).toBe(true)
  })
})

describe('CUSTOM FADER BANK', () => {
  it('[SEL] puts a strip on the chosen fader; copy, paste, clear', () => {
    let s = run(createPm7State(), 'open|c|setup', 'page|setup/custom', 'fb-bay|3', 'fb-layer|1', 'fb-fader|4')
    s = key(s, 'sel-l-7')
    expect(s.custom[1][1][16]).toBe('ch 7')
    expect(s.selected).toBe('ch 1')
    s = run(s, 'choose-in|custom|0|out', 'chosen|mix 3', 'close')
    expect(s.custom[1][1][16]).toBe('mix 3')
    s = run(s, 'fb-copy|', 'fb-bay|0', 'fb-layer|0', 'fb-paste|')
    expect(s.custom[0][0][4]).toBe('mix 3')
    s = run(s, 'fb-clear-bank|', 'over-ok|')
    expect(s.custom[0][0].slice(0, 12).some(Boolean)).toBe(false)
    s = run(s, 'fb-bay|6', 'fb-fader|1', 'choose-in|custom|0|dca', 'chosen|dca 2')
    expect(s.masters[1]).toBe('dca 2')
  })
})

describe('BUS SETUP', () => {
  it('a stereo pair takes the left side, and its signal type is heard', () => {
    let s = start((d) => { d.channels[0].sends.level[2] = -5; d.mixes[2].fader = -7 })
    s = run(s, 'bus-signal|1|STEREO')
    expect([s.buses.stereo[1], s.channels[0].sends.level[3], s.mixes[3].fader, s.mixes[3].name]).toEqual([true, -5, -7, 'MX 4'])
  })
  it('MIX MINUS leaves out its owner', () => {
    let s = run(createPm7State(), 'bus-type|0|MIX MINUS', 'choose-in|owner|1|in', 'chosen|ch 3')
    expect(s.buses.owner[1]).toBe('ch 3')
    expect([s.channels[2].sends.on[1], s.channels[4].sends.on[1], s.channels[4].sends.level[1]]).toEqual([false, true, 0])
    s = run(s, 'bus-type|0|VARI')
    expect(s.buses.owner[1]).toBe('')
  })
  it('send points reach the engine: PRE EQ, POST FADER without FOLLOW ON', () => {
    let s = start((d) => { d.channels[0].fader = -10; d.channels[0].sends.level[0] = 0; d.channels[0].on = false })
    s = run(s, 'sp|ch 1|1')
    expect(s.channels[0].sends.prePoint[0]).toBe(1)
    const post = () => stateGains(s).strips[4]
    expect(post()).toBe(0)
    s = run(s, 'sp|ch 1|7')
    expect(post()).toBeCloseTo(10 ** (-10 / 20), 4)
    s = run(s, 'sp|ch 1|6')
    expect(post()).toBe(0)
    s = produce(s, (d) => { d.channels[0].sends.pre[0] = true })
    expect(stateGains(s).before[0]).toBe(2)
    s = run(s, 'sp-all|in|0')
    expect(stateGains(s).before[0]).toBe(1)
    expect(s.channels[50].sends.prePoint[0]).toBe(0)
    s = run(s, 'sp-to|out|1', 'sp|mix 2|3')
    expect(s.mixes[1].sends.prePoint[1]).toBe(3)
    expect(BUSES).toBe(MIXES + 24)
  })
})

describe('PREFERENCES and PANEL SETTINGS', () => {
  it('banks keep their brightness', () => {
    let s = produce(createPm7State(), (d) => { param(d, '', 'bright-panel')!.set(0.2) })
    s = run(s, 'panel-bank|1')
    expect(s.bright.panel).toBe(1)
    expect(run(s, 'panel-bank|0').bright.panel).toBe(0.2)
  })
  it('AUTO CHANNEL SELECT, USE FADER TOUCH, [FADER BANK] > [SEL] LINK, BAY LINK', () => {
    let s = run(createPm7State(), 'tog|prefs.autoIn')
    expect(produce(s, (d) => moveFader(d, 'l-5', 0)).selected).toBe('ch 5')
    expect(key(s, 'on-l-4').selected).toBe('ch 4')
    s = run(s, 'tog|prefs.bankSelOut', 'pick|opt|prefs.bayLink|L+C')
    s = key(s, 'bank-mix-l')
    expect([s.selected, s.ui.bays[1].bank, s.ui.bays[2].bank]).toEqual(['ch 1', 'mix', 'in1'])
  })
  it('CUE BAY mode and [CUE]-[SEL] LINK', () => {
    const s = run(createPm7State(), 'put|prefs.cueMode|BAY', 'pick|opt|prefs.cueL|B', 'tog|prefs.cueSelL')
    const t = key(s, 'cue-l-2')
    expect([t.cue.dest[1], t.cue.on[1], t.selected]).toEqual([2, true, 'ch 2'])
  })
  it('confirmations can be off, NO. OF BAYS TO USE is one, CHANNEL OFF while muted', () => {
    let s = start((d) => { d.scenes = [{ num: 100, title: 'a', comment: '', protect: false, data: '' }]; d.scene.sel = 100; d.channels.forEach((c) => { c.dca[0] = c.muteGroups[0] = true }); d.muteGroups[0] = true })
    s = run(s, 'tog|prefs.recall', 'pick|opt|prefs.rollBays|1', 'pick|opt|prefs.onMute|CHANNEL OFF')
    expect(key(s, 'scene-recall').scene.cur).toBe(100)
    const r = produce(s, (d) => { d.ui.rollout = { dca: 0, bay: 0, first: 0 } })
    expect([laneIds(r, 1)[0], laneIds(r, 2)[0]]).toEqual(['ch 1', 'ch 25'])
    expect(key(s, 'on-l-1').channels[0].on).toBe(false)
  })
  it('CONSOLE LOCK: nothing works until a screen is touched', () => {
    let s = run(createPm7State(), 'lock|', 'pass-ok|')
    expect(key(s, 'on-l-1')).toBe(s)
    s = run(s, 'unlock|')
    expect(key(s, 'on-l-1').channels[0].on).toBe(false)
  })
  it('settings survive a saved project, broken ones do not', () => {
    const s = start((d) => { d.prefs.fn = 'ISOLATE'; d.udk.keys[1][1] = 'SCENE|INC RECALL'; (d.prefs as { bayLink: string }).bayLink = 'zz'; d.udk.keys[0][0] = 'CH ON|x' })
    const back = parsePm7State(JSON.parse(JSON.stringify(s)))
    expect([back.prefs.fn, back.udk.keys[1][1], back.prefs.bayLink]).toEqual(['ISOLATE', 'SCENE|INC RECALL', 'NONE'])
    expect(key(back, 'udk-1')).toBe(back)
  })
})

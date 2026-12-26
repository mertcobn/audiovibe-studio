// The display menus against the X32 user manual (UM ch. 7) and firmware 4.00: tabs, what each of the
// six encoders turns and pushes, the second encoder row (LAYER), and the pages' YES/NO questions.

import { describe, expect, it } from 'vitest'
import { produce, type Draft } from 'immer'
import { createX32State, CHAN_SAFE_IDS, PARAM_SAFE, parseX32State, type X32State } from './model/state'
import { encoders, openPage, openUtility, pageStep, rowStep, TABS, type Enc } from './ui/screen/specs'
import { saveScene, recallScene, savePreset, loadPreset } from './model/scenes'
import { nodeProcs } from './audio/params'

const edit = (s: X32State, f: (d: Draft<X32State>) => void) => produce(s, f)
const on = (s: X32State, page: Parameters<typeof openPage>[1], tab = 0) => edit(s, (d) => openPage(d, page, tab))
const enc = (s: X32State, i: number): Enc => encoders(s)[i - 1]
const turn = (s: X32State, i: number, n = 1) => edit(s, (d) => enc(s, i).turn!(d, n))
const push = (s: X32State, i: number) => {
  const e = enc(s, i)
  return e.act ? e.act(s) : edit(s, (d) => e.push!(d))
}
const labels = (s: X32State) => encoders(s).map((e) => e.label)

describe('tabs (UM 7.2-7.13, FW 4.00)', () => {
  it('every page has the console\'s tabs', () => {
    expect(TABS.routing).toEqual(['home', 'out 1-16', 'aux out', 'p16 out', 'card out', 'aes50-a', 'aes50-b', 'xlr out', 'user'])
    expect(TABS.setup).toEqual(['global', 'config', 'remote', 'network', 'scribble strip', 'preamps', 'card'])
    expect(TABS.effects).toEqual(['home', 'fx1', 'fx2', 'fx3', 'fx4', 'fx5', 'fx6', 'fx7', 'fx8'])
    expect(TABS.scenes).toEqual(['home', 'scenes', 'bits', 'param safe', 'chan safe', 'midi'])
  })
})

describe('HOME', () => {
  const s0 = on(createX32State(), 'home')

  it('home tab: gain/link, gate, insert position/insert, dyn position/EQ, compressor, pan/LR', () => {
    expect(labels(s0)).toEqual(['Gain', 'Gate', 'Ins Pos', 'Dyn Pos', 'Dynamics', 'Pan'])
    expect(encoders(s0).map((e) => e.pushLabel)).toEqual(['Link', 'Gate', 'Insert', 'EQ', 'Comp', 'LR'])
    let s = push(s0, 1)
    expect(s.strips[0].link).toBe(true)
    expect(s.strips[0].phantom).toBe(false)
    s = turn(s, 3)
    expect(s.strips[0].insertPos).toBe('post')
    s = push(s, 3)
    expect(s.strips[0].insert).toBe(5)
    s = turn(s, 4)
    expect(s.strips[0].dyn.pos).toBe('pre')
  })

  it('LAYER ▼ opens page 2: channel/48V, phase, DCA, mute group, solo, fader/mute', () => {
    const s = edit(s0, (d) => rowStep(d, 1))
    expect(s.ui.layer).toBe(1)
    expect(labels(s)).toEqual(['Channel', 'Phase', 'DCA', 'Mute Grp', 'Solo', 'Fader'])
    let x = push(s, 1)
    expect(x.strips[0].phantom).toBe(true)
    x = turn(x, 3, 2)
    x = push(x, 3)
    expect(x.strips[0].dca[2]).toBe(true)
    x = push(x, 5)
    expect(x.strips[0].solo).toBe(true)
    x = turn(x, 1)
    expect(x.ui.selected).toBe('ch2')
  })

  it('config tab: gain, lo cut, source, delay, insert position, insert', () => {
    const s = on(createX32State(), 'home', 1)
    expect(labels(s)).toEqual(['Gain', 'Lo Cut', 'Source', 'Delay', 'Ins Pos', 'Insert'])
    let x = turn(s, 6, 2)
    x = push(x, 6)
    expect(x.strips[0].insert).toBe(7)
    x = push(x, 4)
    expect(x.strips[0].delay.on).toBe(true)
    const p = nodeProcs(x, 48000)[0]
    expect(p.delay).toBeGreaterThan(0)
  })

  it('gate: threshold, mode (gate, duck, three expanders), attack, hold, release, range; layer 2 key filter', () => {
    const s = on(createX32State(), 'home', 2)
    expect(labels(s)).toEqual(['Thresh', 'Mode', 'Attack', 'Hold', 'Release', 'Range'])
    let x = turn(s, 2, 2)
    expect(x.strips[0].gate.mode).toBe('EXP2')
    x = edit(x, (d) => rowStep(d, 1))
    expect(labels(x)).toEqual(['Thresh', 'Mode', '', 'Filter', 'Type', 'Key Src'])
    x = push(x, 4)
    x = push(edit(x, (d) => void (d.strips[0].gate.on = true)), 4)
    expect(x.strips[0].gate.key.on).toBe(false)
    x = push(x, 4)
    expect(nodeProcs(x, 48000)[0].gate?.filter).not.toBeNull()
  })

  it('dyn: ratio/comp-exp, attack/peak-rms, hold/lin-log, release/auto, gain; layer 2 mix, knee/pre-post', () => {
    const s = on(createX32State(), 'home', 3)
    expect(labels(s)).toEqual(['Thresh', 'Ratio', 'Attack', 'Hold', 'Release', 'Gain'])
    let x = push(push(push(s, 3), 4), 5)
    expect([x.strips[0].dyn.det, x.strips[0].dyn.env, x.strips[0].dyn.auto]).toEqual(['RMS', 'LIN', true])
    x = edit(x, (d) => rowStep(d, 1))
    expect(labels(x).slice(0, 3)).toEqual(['Thresh', 'Mix', 'Knee'])
    x = turn(x, 2, -4)
    expect(x.strips[0].dyn.mix).toBe(80)
    expect(nodeProcs(x, 48000)[0].mix).toBeCloseTo(0.8)
  })

  it('eq: lo cut, freq, gain, Q/reset, type/reset all, band/EQ; LAYER steps the bands', () => {
    const s = on(createX32State(), 'home', 4)
    expect(labels(s)).toEqual(['Lo Cut', 'Freq', 'Gain', 'Q', 'Type', 'Band'])
    let x = turn(s, 3, 8)
    expect(x.strips[0].eq.bands[0].gain).toBe(2)
    x = push(x, 4)
    expect(x.strips[0].eq.bands[0].gain).toBe(0)
    x = edit(x, (d) => rowStep(d, 1))
    expect(x.ui.eqBand).toBe(1)
  })

  it('sends: four sends, the 6th shifts by two (turn) or four (push); layer 2 tap points', () => {
    const s = on(createX32State(), 'home', 5)
    expect(labels(s)).toEqual(['Bus 1', 'Bus 2', 'Bus 3', 'Bus 4', '', 'Sends'])
    expect(labels(turn(s, 6))[0]).toBe('Bus 3')
    expect(labels(push(s, 6))[0]).toBe('Bus 5')
    const x = edit(s, (d) => rowStep(d, 1))
    expect(labels(x)).toEqual(['Tap 1-2', '', 'Tap 3-4', '', '', 'Sends'])
    const y = turn(x, 1)
    expect(y.strips[0].sends.slice(0, 3).map((v) => v.tap)).toEqual(['grp', 'grp', undefined])
    expect(enc(turn(y, 1, -2), 1).text).toBe('Pre Fader')
    expect(y.strips[1].sends[0].tap).toBeUndefined()
  })

  it('main: pan/LR, M/C level/mono, solo, fader/mute', () => {
    const s = on(createX32State(), 'home', 6)
    expect(labels(s)).toEqual(['Pan', 'M/C', '', '', 'Solo', 'Fader'])
  })
})

describe('UTILITY (UM 7.9)', () => {
  it('is a shortcut: HOME → library channel, ROUTING → library routing, EFFECTS → library effects', () => {
    const s = createX32State()
    expect(edit(s, (d) => openUtility(d)).ui).toMatchObject({ page: 'library', tab: 0 })
    expect(edit(on(s, 'routing'), (d) => openUtility(d)).ui).toMatchObject({ page: 'library', tab: 2 })
    expect(edit(on(s, 'effects'), (d) => openUtility(d)).ui).toMatchObject({ page: 'library', tab: 1 })
    expect(edit(on(s, 'scenes'), (d) => openUtility(d)).ui.page).toBe('utility')
  })
})

describe('SETUP', () => {
  it('global: system, sample rate, initialize (asks YES/NO), brightness', () => {
    const s = on(createX32State(), 'setup')
    expect(labels(s)).toEqual(['System', 'Rate', '', 'Initialize', 'Time', 'LCD'])
    let x = edit(s, (d) => void (d.strips[0].fader = 0))
    x = push(x, 4)
    expect(x.ui.confirm).toBe('init:0')
    const no = edit(x, (d) => pageStep(d, -1))
    expect(no.strips[0].fader).toBe(0)
    const yes = edit(x, (d) => pageStep(d, 1))
    expect(yes.strips[0].fader).toBe(createX32State().strips[0].fader)
    expect(yes.ui.tab).toBe(0)
  })

  it('preamps: blocks of eight, LAYER picks the top or bottom four', () => {
    const s = on(createX32State(), 'setup', 5)
    expect(labels(s)).toEqual(['Block', 'CH1', 'CH2', 'CH3', 'CH4', 'Options'])
    expect(labels(edit(s, (d) => rowStep(d, 1))).slice(1, 5)).toEqual(['CH5', 'CH6', 'CH7', 'CH8'])
  })
})

describe('SCENES', () => {
  it('home: scene/GO, skip, undo; scenes tab: load, save, delete (YES/NO)', () => {
    const s = on(createX32State(), 'scenes')
    expect(labels(s)).toEqual(['Scene', 'Skip', 'Cue', '', '', 'Undo'])
    let x = on(s, 'scenes', 1)
    x = push(x, 2)
    expect(x.scenes[0]).not.toBeNull()
    x = push(x, 3)
    expect(x.ui.confirm).toBe('scene:0')
    x = edit(x, (d) => pageStep(d, 1))
    expect(x.scenes[0]).toBeNull()
  })

  it('param safe keeps the safe parameters on a recall; chan safe keeps the safe channels', () => {
    let s = createX32State()
    s = saveScene(s, 1, 'A')
    s = edit(s, (d) => {
      d.strips[0].gain = 30
      d.strips[0].fader = -5
      d.strips[1].fader = -7
      d.paramSafe[PARAM_SAFE.indexOf('In: HA')] = true
      d.chanSafe[CHAN_SAFE_IDS.indexOf('ch2')] = true
    })
    const r = recallScene(s, 1)
    expect(r.strips[0].gain).toBe(30)
    expect(r.strips[0].fader).toBe(createX32State().strips[0].fader)
    expect(r.strips[1].fader).toBe(-7)
  })
})

describe('LIBRARY', () => {
  it('channel: recall list, load, save, delete; a preset loads only what the recall list has on', () => {
    const s = on(createX32State(), 'library')
    expect(labels(s)).toEqual(['Recall', 'Load', 'Save', '', '', ''])
    let x = edit(s, (d) => {
      d.strips[0].eq.on = false
      d.strips[0].gate.on = true
      savePreset(d, 0, 'ch1')
      d.strips[0].eq.on = true
      d.strips[0].gate.on = false
      d.libScope.ch[4] = false
    })
    x = loadPreset(x, 0, 'ch1')
    expect(x.strips[0].gate.on).toBe(true)
    expect(x.strips[0].eq.on).toBe(true)
  })
})

describe('second check against the manual (19 Dec 2026)', () => {
  it('HOME config: the 3rd encoder highlights a source, its push connects it (UM 7.2.2)', () => {
    const s = on(createX32State(), 'home', 1)
    const x = turn(s, 3)
    expect(x.strips[0].source).toBe(s.strips[0].source)
    expect(enc(x, 3).text).toBe('Local 2')
    expect(enc(x, 3).pushLabel).toBe('Connect')
    expect(push(x, 3).strips[0].source).toBe('IN2')
  })

  it('gate and dyn layer 2: the key source is highlighted, then assigned with a push', () => {
    for (const tab of [2, 3]) {
      const s = edit(on(createX32State(), 'home', tab), (d) => rowStep(d, 1))
      const x = turn(s, 6)
      const key = (y: X32State) => (tab === 2 ? y.strips[0].gate.key.src : y.strips[0].dyn.key.src)
      expect(key(x)).toBe('self')
      expect(enc(x, 6).pushLabel).toBe('Assign')
      expect(key(push(x, 6))).toBe('ch1')
    }
  })

  it('EQ: the 2nd push lays the spectrograph under the curve, the 3rd the RTA before / after the EQ (UM 7.2.5, 7.3)', () => {
    const s = on(createX32State(), 'home', 4)
    expect(enc(push(s, 2), 2).on).toBe(true)
    expect(push(s, 2).rta.options[4]).toBe(true)
    expect(push(s, 3).rta.options[3]).toBe(true)
  })

  it('METERS has the RTA tab and its six encoders (UM 7.3)', () => {
    expect(TABS.meters).toEqual(['channel', 'mix bus', 'aux/fx', 'in/out', 'rta'])
    const s = on(createX32State(), 'meters', 4)
    expect(labels(s)).toEqual(['Options', 'View', '', 'Gain', 'Overlay', 'Source'])
    let x = push(s, 1)
    expect(x.rta.options[0]).toBe(true)
    x = push(x, 2)
    expect(x.rta.spectro).toBe(true)
    x = push(x, 4)
    expect(x.rta.auto).toBe(false)
    x = turn(x, 4, 2)
    expect(x.rta.gain).toBe(2)
    x = turn(x, 5, -2)
    expect(x.rta.overlay).toBe(40)
    x = push(turn(x, 6), 6)
    expect(x.rta.source).not.toBe(s.rta.source)
  })

  it('SETUP global: the 5th encoder sets the time and date (UM 7.5.1)', () => {
    const s = on(createX32State(), 'setup')
    expect(labels(s)).toEqual(['System', 'Rate', '', 'Initialize', 'Time', 'LCD'])
    expect(enc(s, 5).pushLabel).toBe('Hour')
    const x = turn(s, 5, 2)
    expect(x.setup.clockOffset).toBe(2 * 3600_000)
    const y = turn(push(s, 5), 5, 1)
    expect(enc(push(s, 5), 5).pushLabel).toBe('Minute')
    expect(y.setup.clockOffset).toBe(60_000)
  })

  it('SETUP config: preferences, link and pan preferences, bus pre-configuration (UM 7.5.2)', () => {
    const s = on(createX32State(), 'setup', 1)
    expect(labels(s)).toEqual(['Preferences', '', '', 'Link', 'Bus Config', ''])
    const x = push(s, 1)
    expect(x.setup.prefs[0]).toBe(!s.setup.prefs[0])
    const y = push(turn(s, 4), 4)
    expect(y.setup.linkPrefs[1]).toBe(!s.setup.linkPrefs[1])
  })

  it('EFFECTS home: left and right input sources (UM 7.7.1)', () => {
    const s = on(createX32State(), 'effects')
    expect(labels(s)).toEqual(['Source L', 'Source R', '', '', 'Type', 'FX'])
    const x = push(turn(s, 2), 2)
    expect(x.fx[0].sourceR).toBe(s.fx[0].sourceR + 1)
  })

  it('MONITOR oscillator: on, freq 1, freq 2/alternate, type, destination/assign (UM 7.10.3)', () => {
    const s = on(createX32State(), 'monitor', 3)
    const e = encoders(s)
    expect(e[1].on).toBeFalsy()
    expect(e[5].pushLabel).toBe('Assign')
    const x = push(turn(s, 6), 6)
    expect(x.osc.dest).not.toBe(s.osc.dest)
    expect(turn(s, 6).osc.dest).toBe(s.osc.dest)
  })
})

describe('third check (26 Dec 2026): what the menus change is heard', () => {
  it('sends into a linked bus pair: one level and a pan; the pan push follows the channel again', () => {
    let s = on(edit(createX32State(), (d) => { d.buses[0].link = d.buses[1].link = true }), 'home', 5)
    expect(labels(s).slice(0, 3)).toEqual(['Bus 1-2', 'Pan 1-2', 'Bus 3'])
    s = turn(s, 2, -10)
    expect(s.strips[0].sends[0].pan).toBe(-20)
    s = push(s, 2)
    expect('pan' in s.strips[0].sends[0]).toBe(false)
    expect('pan' in push(s, 2).strips[0].sends[0]).toBe(true)
  })

  it('a bus preset scheme clears the channels\' own taps', () => {
    let s = on(edit(createX32State(), (d) => { d.strips[3].sends[0].tap = 'preEq' }), 'setup', 1)
    s = push(turn(s, 5), 5)
    expect(s.buses.every((b) => b.tap === 'pre')).toBe(true)
    expect(s.strips[3].sends[0].tap).toBeUndefined()
  })

  it('routing: a direct out as an output source', () => {
    let s = on(createX32State(), 'routing', 1)
    for (let i = 0; i < 8 && enc(s, 3).text !== 'Direct Out'; i++) s = turn(s, 3)
    s = push(turn(s, 4, 2), 4)
    expect(s.routing.out[0]).toBe('ch3')
    expect(enc(s, 4).text).toBe('Ch 03')
  })

  it('effects: LAYER turns the pages of the graphic EQ; FX 5-8 take no reverb; FX 1-4 can be inserts', () => {
    let s = on(edit(createX32State(), (d) => { d.fx[4] = { ...d.fx[4], type: 'GEQ2', params: Array(32).fill(0) } }), 'effects', 5)
    expect(labels(s)[0]).toBe('20')
    s = edit(s, (d) => rowStep(d, 1))
    expect(labels(s)[0]).toBe('80')
    s = turn(s, 1, 4)
    expect(s.fx[4].params[6]).toBe(2)
    s = edit(s, (d) => rowStep(d, 9))
    expect(labels(s)).toEqual(['20k', 'Master', '', '', '', 'Home'])
    let h = on(edit(createX32State(), (d) => { d.ui.fxSlot = 4 }), 'effects')
    const names = new Set<string>()
    for (let i = 0; i < 40; i++) { h = turn(h, 5); names.add(enc(h, 5).text) }
    expect([...names].some((n) => /Reverb|Hall/.test(n))).toBe(false)
    let f = on(createX32State(), 'effects')
    f = push(turn(f, 1, -20), 1)
    expect(f.fx[0].source).toBe(-1)
  })

  it('snippets: only the ticked parameters of the ticked channels come back', () => {
    let s = on(edit(createX32State(), (d) => { d.strips[0].fader = -5; d.strips[0].gain = 20; d.strips[1].fader = -7 }), 'scenes', 2)
    s = push(turn(s, 3, 6), 3) // In: Fader/Pan/Mute
    s = push(s, 5) // CH 1
    s = push(s, 2)
    expect(s.snippets[0]?.name).toBe('Snippet 00')
    s = edit(s, (d) => { d.strips[0].fader = 0; d.strips[0].gain = 0; d.strips[1].fader = 0 })
    s = push(s, 1)
    expect([s.strips[0].fader, s.strips[0].gain, s.strips[1].fader]).toEqual([-5, 0, 0])
    expect(parseX32State(JSON.parse(JSON.stringify(s))).snippets[0]?.chans[0]).toBe(true)
  })

  it('preferences: scene load asks, Scene Advance picks the next scene, Safe Main Levels keeps the main fader', () => {
    let s = edit(createX32State(), (d) => { d.main.fader = -3 })
    s = saveScene(saveScene(s, 0, 'A'), 4, 'B')
    s = edit(s, (d) => { d.main.fader = -9; d.setup.prefs = d.setup.prefs.map(() => true); d.ui.scene = 0 })
    s = push(on(s, 'scenes'), 1)
    expect(s.ui.confirm).toBe('load:0')
    s = edit(s, (d) => pageStep(d, 1))
    expect([s.ui.confirm, s.ui.sceneLoaded, s.ui.scene, s.main.fader]).toEqual([null, 0, 4, -9])
  })
})

describe('SCENES › cue list and midi (UM 7.13.1, 7.13.6)', () => {
  const withCue = () => {
    let s = saveScene(createX32State(), 7, 'Song')
    s = on(edit(s, (d) => void (d.strips[0].fader = -30)), 'scenes')
    // the 3rd encoder adds a cue and opens its name
    return push(s, 3)
  }

  it('the 3rd encoder adds a cue and names it; the 4th and 5th give it a scene and a snippet; the 1st goes', () => {
    let s = withCue()
    expect([s.cues.length, s.setup.showControl, s.ui.nameEdit !== null]).toEqual([1, 'Cues', true])
    expect(labels(s)).toEqual(['Edit', '', '', 'Cursor', 'Char', 'Keys'])
    s = push(turn(s, 5, 3), 5)
    expect(s.cues[0].name.length).toBe(1)
    s = push(s, 6)
    expect(labels(s)).toEqual(['Cue', 'Skip', 'Cue', 'Scene', 'Snippet', 'Undo'])
    s = push(turn(s, 4, 8), 4)
    expect(s.cues[0].scene).toBe(7)
    s = push(s, 1)
    expect([s.strips[0].fader, s.ui.cueLoaded, s.ui.sceneLoaded]).toEqual([createX32State().strips[0].fader, 0, 7])
    s = push(s, 2)
    expect(s.cues[0].skip).toBe(true)
  })

  it('the 3rd encoder also renames and deletes (YES/NO) the picked cue', () => {
    let s = push(withCue(), 6)
    s = push(turn(s, 3, 3), 3)
    expect(s.ui.nameEdit).not.toBeNull()
    s = push(turn(push(s, 6), 3, 4), 3)
    expect(s.ui.confirm).toBe('delcue:0')
    expect(edit(s, (d) => pageStep(d, 1)).cues).toEqual([])
  })

  it('with Confirm Scene Load a cue asks first', () => {
    let s = edit(push(withCue(), 6), (d) => void (d.setup.prefs[2] = true))
    s = push(s, 1)
    expect([s.ui.confirm, s.ui.cueLoaded]).toEqual(['cue:0', -1])
    expect(edit(s, (d) => pageStep(d, 1)).ui.cueLoaded).toBe(0)
  })

  it('midi tab: the cue, its event type, channel, number and value', () => {
    let s = on(push(withCue(), 6), 'scenes', 5)
    expect(labels(s)).toEqual(['Cue', '', 'Type', '', '', ''])
    s = turn(s, 3, 3)
    expect(labels(s)).toEqual(['Cue', '', 'Type', 'Channel', 'Note', 'Velocity'])
    s = turn(turn(turn(s, 4, 4), 5, 60), 6, 100)
    expect(s.cues[0].midi).toEqual({ type: 3, ch: 5, p1: 60, p2: 100 })
    s = turn(s, 3, -2)
    expect(labels(s)).toEqual(['Cue', '', 'Type', 'Channel', 'Program', ''])
  })

  it('SETUP › config › Show Control picks what the home tab walks', () => {
    let s = on(createX32State(), 'setup', 1)
    s = push(turn(s, 1, 9), 1)
    expect(s.setup.showControl).toBe('Snippets')
    expect(labels(on(s, 'scenes'))[0]).toBe('Snippet')
    s = push(turn(s, 1, -2), 1)
    expect(s.setup.showControl).toBe('Cues')
  })
})

describe('SETUP › global System, console lock', () => {
  const sys = (n: number) => push(turn(on(createX32State(), 'setup'), 1, n), 1)
  const yes = (s: X32State) => edit(s, (d) => pageStep(d, 1))
  it('asks, then shuts down, reboots or locks; an update finds no file', () => {
    expect(sys(0).ui.confirm).toBe('sys:0')
    expect(edit(sys(0), (d) => pageStep(d, -1)).ui.power).toBe('on')
    expect(yes(sys(0)).ui.power).toBe('off')
    expect(yes(sys(1)).ui.power).toBe('boot')
    expect(yes(sys(2)).ui.confirm).toBe('info:update')
    expect(yes(yes(sys(2))).ui.confirm).toBeNull()
    expect(yes(sys(3)).ui.locked).toBe(true)
  })
  it('a console opens switched on and unlocked', () => {
    const s = edit(yes(sys(0)), (d) => void (d.ui.locked = true))
    const back = parseX32State(JSON.parse(JSON.stringify(s)))
    expect([back.ui.power, back.ui.locked]).toEqual(['on', false])
  })
})

describe('MONITOR › talk: the lamp (UM 7.10.2)', () => {
  it('the 6th encoder dims and switches it', () => {
    let s = on(createX32State(), 'monitor', 1)
    expect(enc(s, 6).label).toBe('Lamp')
    s = push(turn(s, 6, -2), 6)
    expect(s.setup.lamp).toEqual({ level: 40, on: true })
    expect(parseX32State(JSON.parse(JSON.stringify(s))).setup.lamp).toEqual({ level: 40, on: true })
  })
})

describe('ROUTING › user (firmware 4)', () => {
  it('user in: slot, category, source; a channel block set to User In plays them', () => {
    let s = on(createX32State(), 'routing', 8)
    expect(labels(s)).toEqual(['Direction', 'User In', 'Category', 'Source', '', ''])
    s = turn(s, 2)
    s = push(turn(s, 4, 8), 4)
    expect(s.routing.userIn.slice(0, 3)).toEqual(['IN1', 'IN10', 'IN3'])
    s = on(s, 'routing', 0)
    s = push(turn(s, 1, 4), 1)
    expect(s.strips.slice(0, 2).map((c) => c.source)).toEqual(['UIN1', 'UIN2'])
    expect(enc(s, 1).text).toBe('User 1-8')
  })
  it('user out: 48 slots, also outputs and inputs; XLR out can take a user block', () => {
    let s = push(on(createX32State(), 'routing', 8), 1)
    expect(labels(s)[1]).toBe('User Out')
    s = turn(s, 2, 99)
    expect(s.ui.row).toBe(47)
    s = push(turn(turn(s, 3, 1), 4, 4), 4)
    expect(s.routing.userOut[47]).toBe('IN5')
    s = on(s, 'routing', 7)
    s = push(turn(s, 1, 4), 1)
    expect(s.routing.xlr[0]).toBe('User 1-4')
  })
  it('the gain knob turns the head amp of the input a channel plays', () => {
    let s = edit(createX32State(), (d) => { d.strips[0].source = 'UIN1'; d.routing.userIn[0] = 'IN9' })
    s = turn(on(s, 'home'), 1, 4)
    expect([s.strips[0].gain, s.strips[8].gain]).toEqual([0, 2])
  })
})

describe('ASSIGN MIDI and DAW REMOTE (UM p72-73)', () => {
  it('the MIDI category: kind, channel, number, then Assign', () => {
    let s = edit(createX32State(), (d) => {
      openPage(d, 'assign')
      pageStep(d, 1)
    })
    const cat = encoders(s)[2]
    s = produce(s, (d) => cat.turn!(d, 9))
    expect(encoders(s)[2].text).toBe('MIDI')
    s = produce(s, (d) => encoders(s)[4].turn!(d, 2))
    s = produce(s, (d) => encoders(s)[5].turn!(d, 20))
    expect(encoders(s).slice(3).map((e) => e.text)).toEqual(['CC', '3', '20'])
    s = produce(s, (d) => encoders(s)[3].push!(d))
    expect(s.assign.knobs[0]).toBe('mcc:3:20')
  })
})

// @vitest-environment jsdom
// What a touch on the PM7's two screens does (OM p.99-107, p.190-237): every button and knob of every window does something,
// and the ones the manual describes do what it says.
import { produce, type Draft } from 'immer'
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pm7Meters } from '../meters'
import { pressButton, turnTouch } from '../model/panel'
import { activeKnob } from '../model/screen'
import { DIR } from '../model/files'
import { mountOnline } from '../model/dante'
import { createPm7State, newScene, parsePm7State, type Pm7State } from '../model/state'
import { Front } from './Front'

afterEach(cleanup)
beforeEach(() => pm7Meters.setState(pm7Meters.getInitialState(), true))

function live(setup?: (s: Pm7State) => void) {
  const box = { s: createPm7State() }
  setup?.(box.s)
  const view = () => <Front label="PM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const q = (sel: string) => { const e = r.container.querySelector(sel); if (!e) throw new Error(sel); return e }
  let pointerId = 1
  const tap = (sel: string, shift = false) => { pointerId++; fireEvent.pointerDown(q(sel), { button: 0, buttons: 1, pointerId }); fireEvent.pointerUp(window, { pointerId, shiftKey: shift }) }
  return {
    box, c: r.container, q,
    btn: (id: string, shift = false) => tap(`[data-btn="${id}"]`, shift),
    turn: (id: string, shift = false) => tap(`[data-turn="${id}"]`, shift),
    wheel: (id: string, n = 1) => { for (let i = 0; i < Math.abs(n); i++) fireEvent.wheel(q(id), { deltaY: n > 0 ? -100 : 100 }) },
    key: (id: string) => tap(`[data-key="${id}"]`),
    has: (id: string) => r.container.querySelector(`[data-btn="${id}"]`) !== null,
  }
}
const ids = (c: Element, attr: string) => [...new Set([...c.querySelectorAll(`[data-bay-screen] [${attr}]`)].map((e) => e.getAttribute(attr)!))]

describe('nothing on the screens is dead', () => {
  const busy = (s: Pm7State) => {
    s.selected = 'ch 5'
    s.channels.forEach((c) => { c.fader = -20; c.gain = 20; c.sends.level.fill(-20); c.dgain = -5; c.muteGroups[0] = c.dca[0] = true })
    s.ui.buffers = { eq: JSON.stringify({ ...s.channels[0].eq, on: false }), dyn: JSON.stringify({ ...s.channels[0].dyn[0], ratio: 5 }), delay: JSON.stringify({ on: true, ms: 5, point: 'PRE EQ' }) }
    const c = s.channels[4]
    c.eq.on = false
    c.sends.pre.fill(true, 10)
    c.eq.bands[0].gain = 3
    c.hpf.on = true
    c.banks.b = [true, false, true]
    c.dyn.forEach((d) => { d.threshold = -30 })
    c.delay.ms = 20
    s.cue.on[4] = true
    s.cue.dest[4] = 3
    s.ui.sendTo = 'mix 14'
    s.ui.copy = { ch: [4, 30], bus: [2, 9] }
    s.ui.entry = '12'
    s.ui.assign = { dca: 0, mute: 0, bySel: false }
    s.ui.touch = 'fader'
    s.libs.eq = [{ no: 1, title: 'a', type: 'INPUT', data: '{"eq":{"on":true}}' }]
    s.ui.lib = 1
    s.portToPort['OUT 0'] = 'OMNI 1'
  }
  const cases: [string, (s: Pm7State) => void][] = [
    ['the two views', () => {}],
    ['the views of a MIX', (s) => { s.selected = 'mix 3'; s.mixes.forEach((m) => { m.dyn.forEach((d) => { d.threshold = -30 }) }); s.mixes.forEach((m) => { m.sends.level.fill(-20) }); s.ui.bays[0].bank = 'mix'; s.ui.bays[0].sendKind = 'mtx' }],
    ['meters IN/OUT', (s) => { s.ui.meters = 'IN/OUT' }],
    ...['ch/gain', 'ch/eq/1ch', 'ch/eq/in1', 'ch/eq/mtx', 'ch/dyn/1ch', 'ch/dyn/in2', 'ch/ins/1ch', 'ch/ins/i1', 'ch/ins/do', 'ch/delay/12ch', 'ch/delay/mix', 'ch/delay/point', 'ch/to', 'ch/from', 'ch/st', 'ch/dca/1ch', 'ch/dca/dca', 'ch/dca/mute', 'ch/flow', 'meter/in', 'meter/out', 'meter/dca']
      .map((p): [string, (s: Pm7State) => void] => [p, (s) => { s.ui.popup = p; s.ui.popupBay = 1 }]),
    ['an LCR channel', (s) => { s.ui.popup = 'ch/st'; s.channels.forEach((c) => { c.lcr.on = true }) }],
    ...['patch/in', 'patch/out', 'patch/direct', 'patch/port', 'patch/rec', 'patch/name']
      .map((p): [string, (s: Pm7State) => void] => [p, (s) => { s.ui.popup = p; s.ui.popupBay = 1; s.ui.patch.cont = '{"selected":"ch 9"}' }]),
    ...['main', 'settings', 'source', 'cue', 'cueset', 'osc', 'talk', 'groups', 'phones', 'rta', 'eq/monitor.eq.0', 'eq/cue.eq.1']
      .map((p): [string, (s: Pm7State) => void] => [`monitor/${p}`, (s) => { s.ui.popup = `monitor/${p}`; s.ui.popupBay = 1; s.monitor.eq[0].bands[0].gain = s.cue.eq[1].bands[0].gain = 3; s.osc.to['ch 1'] = true; s.osc.mode = 'SINE WAVE 2CH'; s.talk.input.port = 'OMNI 1' }]),
    ...['main', 'config', 'hy', 'hynet', 'net', 'sync', 'clock', 'comp', 'gpi', 'gpi2', 'date', 'maint', 'fcal', 'tcal', 'init', 'pref1', 'pref2', 'pref3', 'pref4', 'bus', 'spin', 'spout', 'keys', 'knobs', 'custom']
      .map((p): [string, (s: Pm7State) => void] => [`setup/${p}`, (s) => { s.ui.popup = `setup/${p}`; s.ui.popupBay = 1; s.buses.minus[1] = true; s.custom[0][0][0] = 'ch 1'; s.ui.setup.fclip = 'ch 2|ch 3'; s.ui.setup.spTo = ['mix 5', 'mtx 5']; s.ui.setup.date.offset = Date.UTC(2020, 5, 15, 12, 30, 30) - Date.now(); for (const k of ['contrast', 'name', 'color', 'panel', 'screen', 'lamp'] as const) s.bright[k] = 0.5; for (const n of [s.setup.net, s.setup.dnet]) n.mask.fill(9) }]),
    ...[['setup/keys', 'udk|key|0|0'], ['setup/knobs', 'udk|knob|0|0'], ['setup/knobs', 'udk|enc|0|1'], ['setup/gpi2', 'udk|gpo|0|0'], ['setup/main', 'pass|set'], ['setup/custom', 'grid|custom|0|in'], ['setup/custom', 'grid|custom|0|dca'], ['setup/bus', 'grid|owner|2|in'], ['setup/main', 'lib|setup']]
      .map(([popup, sub]): [string, (s: Pm7State) => void] => [sub, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }); s.ui.setup.pick = 'MUTE MASTER|MASTER 1|ON'; s.ui.setup.pass = ['1', '1']; s.custom[0][0][0] = 'ch 1'; s.ui.setup.fclip = 'ch 2|ch 3'; Object.assign(s.bright, { contrast: 0.5, name: 0.5, color: 0.5, panel: 0.5, screen: 0.5, lamp: 0.5 }) }]),
    ...['io/CS1', 'io/M1', 'card/CS1:OMNI/in/0', 'card/CS1:OMNIOUT/out/0', 'card/CS1:AES/in/0', 'card/CS1:AES/out/0', 'card/M1:RY1/in/1', 'card/M1:RY5/in/0', 'card/M1:RY6/in/0', 'card/M1:RY6/out/1']
      .map((p): [string, (s: Pm7State) => void] => [`setup/${p}`, (s) => { s.ui.popup = `setup/${p}`; s.ui.popupBay = 1; s.racks = [1, 2].map((unit) => ({ unit, psuA: true, psuB: true, v48: true })); s.io.twin['M1:RY2'] = false }]),
    ...['pc', 'cc', 'fstart'].map((p): [string, (s: Pm7State) => void] => [`setup/${p}`, (s) => { Object.assign(s.ui, { popup: `setup/${p}`, popupBay: 1 }); Object.assign(s.ui.midi, { row: 1, no: 5, cc: 7, port: 1 }); s.setup.pc['2|6'] = 100; s.setup.cc[7] = 'CH1|FADER H'; s.setup.fstart.on[1] = { 'ch 2': true } }]),
    ...[['setup/pc', 'pcset'], ['setup/cc', 'udk|cc|0|5'], ['setup/fstart', 'grid|start|0|in'], ['setup/fstart', 'grid|start|0|dca']].map(([popup, sub]): [string, (s: Pm7State) => void] => [sub, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }); s.scenes = [newScene(100, 'a'), newScene(200, 'b')]; Object.assign(s.ui.midi, { scene: false, pick: 0 }); s.ui.setup.pick = 'CH1|FADER H'; s.setup.pc['1|1'] = 100; s.setup.cc[1] = 'CH1|FADER H'; s.setup.fstart.on[0] = { 'ch 1': true } }]),
    ['TWINLANe RACK SELECT', (s) => { Object.assign(s.ui, { popup: 'setup/config', sub: 'tw-sel|4', popupBay: 1 }); s.offRacks = [2] }],
    ...([['io/M2', ''], ['io/M2', 'cs-sel|V2:RY2|RY16-AE|0'], ['io/M2', 'cs-sel|V2:MY1|MY16-AE|0'], ['io/M2', 'cs-sel|V2:MY1|BLANK|1'], ['io/M2', 'cs-sel|V2:HY2|HY144-D|0'], ['io/CS1', 'cs-sel|CS1:MY1|BLANK|0']] as const).map(([p, sub]): [string, (s: Pm7State) => void] => [`offline ${p} ${sub}`, (s) => { Object.assign(s.ui, { popup: `setup/${p}`, sub, popupBay: 1 }); s.offRacks = [2]; s.offCards = { 'V2:RY1': 'RY16-DA', 'V2:RY2': 'RY16-AE', 'V2:MY1': 'MY16-AE', 'V2:HY2': 'HY144-D' } }]),
    ['TWINLANe offline M2', (s) => { Object.assign(s.ui, { popup: 'setup/config', popupBay: 1 }); s.offRacks = [2] }],
    ...[['setup/hy', ''], ['setup/hy', 'dt-sel|0'], ['setup/hy', 'dt-sel|5'], ['setup/hy', 'dt-io|0'], ['setup/hy', 'dt-ha|0|0'], ['setup/hy', 'dt-sel|6'], ['setup/hy', 'dt-setup'], ['setup/hy', 'dt-patch|in'], ['setup/hy', 'dt-patch|out']].map(([popup, sub]): [string, (s: Pm7State) => void] => [`HY SLOT2 ${sub}`, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }); s.online = [{ unit: 1, model: 'Rio3224-D3' }, { unit: 2, model: 'Rio3224-D' }]; mountOnline(s, s.online); s.patch.inputs[0] = 'DANTE 1'; s.ui.dt.tab = sub === 'dt-sel|5' ? 'MANUAL' : sub === 'dt-sel|6' ? 'SUPPORTED DEVICE' : 'DEVICE LIST'; s.ui.dt.label = 'DAW'; Object.assign(s.ui.dt, { id: 2, sec: 'REDUNDANT', ins: 32, outs: 32 }) }]),
    ...[['setup/save', ''], ['setup/save', 'sl-select'], ['setup/save', 'sl-name'], ['setup/csv', ''], ['setup/save', 'sl-mkdir'], ['setup/save', 'sl-paste'], ['setup/save', 'sl-rename'], ['setup/save', 'sl-comment']].map(([popup, sub]): [string, (s: Pm7State) => void] => [`${popup} ${sub}`, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }); const file = (name: string, type: string, lock = false) => ({ name, comment: 'a', type, stamp: '2026.12.29 23:00:01', lock, dir: 'SHOWS' }); s.usbFiles = [{ ...file('SHOWS', DIR), dir: '' }, file('DAY1', DIR), file('A.PM7ALL', 'ALL'), file('B.PM7PART', 'SCENE', true), file('InName.csv', 'CSV'), file('MixName.csv', 'CSV')]; Object.assign(s.ui.fs, { name: 'SHOW', dir: 'SHOWS', text: 'X', clip: { name: popup === 'setup/csv' ? 'InName.csv' : 'A.PM7ALL', comment: '', type: popup === 'setup/csv' ? 'CSV' : 'ALL' }, row: popup === 'setup/csv' ? 4 : 2, tab: 'PLUG-IN/GEQ', data: 'P REVX' }); s.libs.plug = ['REV-X', 'U76'].map((type, i) => ({ no: i + 1, title: type, type, data: '{}' })) }]),
    ...[false, true].map((direct): [string, (s: Pm7State) => void] => [`LOAD SELECT ${direct}`, (s) => { Object.assign(s.ui, { popup: 'setup/save', sub: 'sl-pick', popupBay: 1 }); s.usbFiles = ['A', 'B'].map((name) => ({ name, comment: '', type: 'ALL', stamp: '', lock: false, dir: '' })); s.libs.plug = [{ no: 9, title: 'x', type: 'REV-X', data: '{}' }]; Object.assign(s.ui.fs, { tab: 'PLUG-IN/GEQ', data: 'P REVX', direct, multi: true, checks: [0], load: { name: 'A', type: 'ALL', has: { 'P REVX': [{ no: 1, title: 'a' }, { no: 2, title: 'b' }], 'P U76': [{ no: 1, title: 'c' }], GEQ: [{ no: 1, title: 'd' }], SCENE: [{ no: 100, title: 'e' }] } } }) }]),
    ...[['trim', 0], ['log', 0], ['lic', 0], ['fcal', 1], ['fcal', 3], ['fcal', 0], ['tcal', 9], ['tcal', 8]].map(([p, step]): [string, (s: Pm7State) => void] => [`setup/${p} ${step}`, (s) => { Object.assign(s.ui, { popup: `setup/${p}`, popupBay: 1 }); s.ui.setup.cal = p === 'tcal' ? [0, -1, Number(step) - 8 + 2] : [step === 0 ? 0 : 1, Number(step), -1]; s.log = Array.from({ length: 30 }, (_, at) => ({ at, type: at % 2 ? 'INFO' : 'CAUTION', text: 'a' })); s.ui.setup.logTop = 5; s.setup.trim['in:OMNI 1'] = 1 }]),
    ['ROUTING MODE', (s) => { Object.assign(s.ui, { popup: 'setup/io/M1', sub: 'iomode|M1|1', popupBay: 1 }); s.racks = [{ unit: 1, psuA: true, psuB: true, v48: true }] }],
    ['TWINLANe changes', (s) => { Object.assign(s.ui, { popup: 'setup/io/M1', ioDraft: 'M1:RY1', popupBay: 1 }); s.racks = [{ unit: 1, psuA: true, psuB: true, v48: true }] }],
    ...['menu', 'link', 'linkch', 'copy', 'move', 'default'].map((p): [string, (s: Pm7State) => void] => [`job/${p}`, (s) => { s.ui.popup = `job/${p}`; s.ui.popupBay = 1; s.links.of[4] = s.links.of[5] = 0; Object.assign(s.ui.job, { picks: 'ch 9|ch 10', from: 'ch 1', step: 'to' }) }]),
    ...['list', 'safe', 'overlay', 'events', 'focus', 'fade', 'gpi', 'paste', 'focus/bus', 'focus/rack', 'safe/bus', 'store'].map((p): [string, (s: Pm7State) => void] => [`scene ${p}`, (s) => {
      Object.assign(s.ui, { popup: p === 'store' ? p : `scene/${p}`, popupBay: 1, popupNum: 300 }); s.scenes = [newScene(100, 'a'), newScene(200, 'b'), newScene(300, 'c')]; Object.assign(s.scene, { sel: 200, cur: 100, back: '100|' })
      s.channels.forEach((c) => { c.fader = -10; c.sends.level.fill(-10) }); s.events.list = ['M', 'I600', 'T5'].map((trig) => ({ trig, what: '' })); Object.assign(s.ui.ev, { at: 1, last: 1, undo: '[]' }); s.events.mode = 'MANUAL'; Object.assign(s.ui.sc, { draft: p === 'gpi' ? '-'.repeat(16) : p === 'fade' ? '{"fade":1,"to":"1"}' : '', to: '200', open: 'mtx|dg', title: 'ab', comment: 'c', at: 100 }); s.ui.kbd.clip = 'x' }]),
    ...[['scene/paste', 'scenes'], ['scene/events', 'event'], ['scene/events', 'trig|event']].map(([popup, sub]): [string, (s: Pm7State) => void] => [sub, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }); s.scenes = [newScene(100, 'a'), newScene(200, 'b')]; s.events.list = [{ trig: 'T5', what: '' }, { trig: 'M', what: '' }]; s.ui.ev.draft = sub === 'event' ? 'SCENE' : 'T,1,1,1,1' }]),
    ['noise', (s) => { s.ui.popup = 'monitor/osc'; s.osc.mode = 'BURST NOISE'; s.osc.lpf.freq = 5000 }],
    ...[['monitor/source', 'grid|define|0|in'], ['monitor/source', 'grid|define|0|out'], ['monitor/source', 'grid|define|0|direct'], ['monitor/cue', 'grid|safe|0|in'], ['monitor/cue', 'grid|safe|0|out'], ['monitor/groups', 'grid|talk|0|out'], ['monitor/talk', 'port|in|tb'], ['monitor/source', 'port|in|din 3'], ['monitor/cue', 'port|out|cue a r'], ['monitor/settings', 'port|out|mon b c'], ['monitor/rta', 'port|in|rta 1']]
      .map(([popup, sub]): [string, (s: Pm7State) => void] => [sub, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1, port: 1 }); s.monitor.defines[0] = ['ch 1', 'ch 2', '', '', '', '', '', '']; s.talk.groups[0] = { 'mix 1': true } }]),
    ...[['ch/eq/1ch', 'lib|eq|0'], ['patch/name', 'name|ch 5'], ['patch/name', 'name|dca 1|kbd'], ['patch/name', 'name|mute 1'], ['ch/delay/12ch', 'scale'], ['ch/delay/12ch', 'time|ch 5'], ['ch/to', 'copy|level|ch 5|3'], ['ch/eq/1ch', 'set|eq|ch 5'], ['ch/dca/dca', 'choose|dca||0|in'], ['ch/dca/mute', 'choose|mute||0|out'], ['ch/dyn/1ch', 'choose|key|ch 5|0|in'], ['ch/dyn/1ch', 'choose|port|ch 5|0'], ['ch/ins/1ch', 'choose|dout|ch 5|0'], ['ch/dyn/1ch', 'list|dyn1-type|ch 5|24|300|113|c']]
      .map(([popup, sub]): [string, (s: Pm7State) => void] => [sub, (s) => { Object.assign(s.ui, { popup, sub, popupBay: 1 }) }]),
  ]
  it.each(cases)('%s', (_, set) => {
    const errors = vi.spyOn(console, 'error')
    const t = live((s) => { busy(s); s.ui.bays[1].layer = 0; set(s) })
    // a key used twice, NaN in a path…
    expect(errors).not.toHaveBeenCalled()
    errors.mockRestore()
    const from = t.box.s
    const same = (change: (d: Draft<Pm7State>) => void) => produce(from, change) === from
    const dead = [...ids(t.c, 'data-btn').filter((id) => same((d) => pressButton(d, id))), ...ids(t.c, 'data-turn').filter((id) => same((d) => turnTouch(d, id, 1)))]
    // what already is what it chooses: the open page, the chosen point or type, the selected strip, the layer on the bay
    // empty templates and an empty clipboard give nothing; the cursor is at the left end
    // a strip's only cue bus stays on
    const now = /^(cs-pick|cs-page|tw-sel|tw-pick|trim-comp|trim-card|sl-save|sl-row|sl-tab|ll-by|dt-tab|dt-pick|dt-id|dt-sec|dt-by|dt-bit|dt-lat|dt-patch|dt-jump|dt-sort|dt-ha|dt-slot|io\|mode-pick|pc-list|pc-type|fs-port|fs-mode|put|scn-sel|scn-scenes|f-row|ov-zero|ov-cell|ev-recall|ev-move|ev-undo|scn-tab|scn-cur|scn-many|scn-to|ev-mode|ev-kind|ev-field|ev-follow|f-tab|fade-page|scn-do|scn-paste-go|job-pick|job-out|job-page|job-step|job-unlink|sp|sp-all|fb-clear|fb-open|maint|udk-tab|fb-bay|fb-layer|fb-fader|bus-tab|bus-signal|bus-type|sp-page|dev|pass-field|panel-bank|osc-tab|cue-page|cue-dest|cue-all|choose-in|port-group|port-pick|port-none|lib|template|color|icon|page|show|port-mode|grid|tab|sel|group|bank|point|pick|eq-tab|choose|bridge)\||^flip\|.*\|(a|b)$|^time\||^type\|(PASTE|BS|LEFT|TAB)$/
    expect(dead.filter((id) => !now.test(id))).toEqual([])
    expect(dead.filter((id) => !/^(cue-|sp|bus-|fb-)/.test(id)).length).toBeLessThan(22)
  }, 60_000)
})

describe('OVERVIEW and SELECTED CHANNEL VIEW', () => {
  it('a knob goes to the encoder under it and to [TOUCH AND TURN]; touched again it opens its window', () => {
    const t = live()
    t.turn('l|ch 3|pan')
    expect(t.box.s).toMatchObject({ selected: 'ch 3', ui: { touch: 'pan', popup: '' } })
    t.wheel('[data-knob="screen-l-7"]', 3)
    expect(t.box.s.channels[6].pan).toBe(3)
    t.turn('l|ch 3|pan')
    expect(t.box.s.ui).toMatchObject({ popup: 'ch/st', popupBay: 0 })
    t.btn('close')
    expect(t.box.s.ui.popup).toBe('')
  })
  it('a send opens SENDS TO with its bus', () => {
    const t = live()
    t.turn('l|ch 1|send-4')
    t.turn('l|ch 1|send-4')
    expect(t.box.s.ui).toMatchObject({ popup: 'ch/to', sendTo: 'mix 5' })
  })
  it('each of the twelve encoders keeps the knob touched last over it', () => {
    const t = live()
    t.turn('c|ch 1|hpf')
    t.wheel('[data-knob="screen-c-8"]')
    expect(t.box.s.channels[0].hpf.freq).toBeGreaterThan(80)
    t.turn('c|ch 1|dyn2-threshold')
    t.wheel('[data-knob="screen-c-8"]')
    expect(t.box.s.channels[0].dyn[1].threshold).toBeGreaterThan(-20)
  })
  it('fields open their windows on the same screen', () => {
    const t = live()
    for (const [btn, page] of [['win|l|ch/eq|ch 2', 'ch/eq/1ch'], ['win|l|ch/dyn|ch 2', 'ch/dyn/1ch'], ['win|l|ch/ins|ch 2', 'ch/ins/1ch'], ['win|l|ch/delay|ch 2', 'ch/delay/12ch'], ['win|l|ch/dca|ch 2', 'ch/dca/1ch']]) {
      t.btn(btn)
      expect(t.box.s.ui).toMatchObject({ popup: page, popupBay: 0 })
      expect(t.box.s.selected).toBe('ch 2')
      t.btn('close')
    }
  })
  it('the meter area recalls layers, shows outputs and clears the cue', () => {
    const t = live()
    t.btn('bridge|l|ch|7')
    expect(t.box.s.ui.bays[0]).toMatchObject({ bank: 'in2', layer: 1 })
    t.q('[data-strip="ch 85"]')
    t.key('cue-l-1')
    t.btn('bridge|c|cue|0')
    expect(t.box.s.cue.on.some(Boolean)).toBe(false)
    t.btn([...ids(t.c, 'data-btn')].find((b) => b.startsWith('list|meters|c'))!)
    t.btn('pick|meters|c|OUTPUT')
    expect(t.has('bridge|c|dca|1')).toBe(true)
    t.btn([...ids(t.c, 'data-btn')].find((b) => b.startsWith('list|meters|c'))!)
    t.btn('pick|meters|c|FULL SCREEN')
    expect(t.box.s.ui.popup).toBe('meter/in')
  })
})

describe('CH PARAMETER', () => {
  const at = (popup: string, more?: (s: Pm7State) => void) => live((s) => { s.ui.popup = popup; s.ui.popupBay = 1; s.ui.bays[1].layer = 0; more?.(s) })
  it('EQ: the encoders turn band 1 Q, FREQUENCY, GAIN and on; A/B, COPY, COMPARE, FLAT and DEFAULT', () => {
    const t = at('ch/eq/1ch')
    t.wheel('[data-knob="screen-c-3"]', 6)
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(3)
    t.btn('bank|ch 1|0|b')
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(0)
    t.btn('bank|ch 1|0|a')
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(3)
    t.btn('edit|copy|ch 1|0')
    t.btn('edit|flat|ch 1|0')
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(0)
    t.btn('edit|compare|ch 1|0')
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(3)
    t.btn('edit|compare|ch 1|0')
    expect(t.box.s.channels[0].eq.bands[0].gain).toBe(0)
    t.btn('edit|paste|ch 1|0')
    t.btn('edit|default|ch 1|0')
    expect(t.box.s.channels[0].eq).toEqual(createPm7State().channels[0].eq)
  })
  it('DYNAMICS: another type brings its own knobs, and a channel can key it', () => {
    const t = at('ch/dyn/1ch')
    expect(t.c.querySelector('[data-turn="c|ch 1|dyn1-ratio"]')).toBeNull()
    t.btn([...ids(t.c, 'data-btn')].find((b) => b.startsWith('list|dyn1-type'))!)
    t.btn('pick|dyn1-type|ch 1|EXPANDER')
    t.q('[data-turn="c|ch 1|dyn1-ratio"]')
    t.btn([...ids(t.c, 'data-btn')].find((b) => b.startsWith('list|dyn1-src'))!)
    t.btn('pick|dyn1-src|ch 1|OTHER PRE EQ')
    t.btn('member|ch 9')
    expect(t.box.s.channels[0].dyn[0].keySrc).toBe('ch 9')
    t.btn('flip|ch 1|keycue-1')
    expect(t.box.s.cue.key).toBe('ch 1|0')
    t.btn('close')
    expect(t.box.s.cue.key).toBe('')
  })
  it('DELAY: a time typed in the chosen unit; ENTER & NEXT goes to the next channel', () => {
    const t = at('ch/delay/12ch')
    t.btn('ask|scale')
    t.btn('pick|scale||meter')
    t.btn('close')
    t.btn('ask|time|ch 1')
    for (const k of ['3', '4', '.', '3', '5', '9']) t.btn(`digit|${k}`)
    t.btn('time|next')
    expect(t.box.s.channels[0].delay.ms).toBeCloseTo(100, 3)
    expect(t.box.s.ui.sub).toBe('time|ch 2')
    t.btn('close')
    expect(t.box.s.ui).toMatchObject({ sub: '', popup: 'ch/delay/12ch' })
  })
  it('SENDS TO: [SHIFT] and ON opens PARAMETER COPY, EXECUTE copies it to the ranges', () => {
    const t = at('ch/to')
    t.btn('flip|ch 1|send-on-0')
    t.btn('flip|ch 1|send-on-0', true)
    expect(t.box.s.ui.sub).toBe('copy|on|ch 1|0')
    t.wheel('[data-turn="c||to-ch"]', 3)
    t.wheel('[data-knob="screen-c-4"]', 1)
    t.btn('execute|')
    const on = t.box.s.channels.map((c) => c.sends.on)
    expect([on[3][0], on[3][1], on[4][0], on[3][2]]).toEqual([false, false, true, true])
    t.btn('all-pre|')
    expect(t.box.s.channels.every((c) => c.sends.pre[0])).toBe(true)
  })
  it('a stereo pair has PAN and LEVEL in SENDS TO and one column in SENDS FROM', () => {
    const t = at('ch/to', (s) => { s.buses.stereo[0] = true })
    t.q('[data-turn="c|ch 1|send-0"]')
    t.wheel('[data-turn="c|ch 1|send-1"]', 5)
    expect(t.box.s.channels[0].sends.level[0]).toBe(t.box.s.channels[0].sends.level[1])
    t.btn('tab|ch/from')
    expect(t.has('flip|ch 1|send-on-0')).toBe(true)
    expect(t.has('flip|ch 1|send-on-1')).toBe(false)
  })
  it('DCA / MUTE ASSIGN: the group\'s name opens NAME, and the groups show the names (OM p.231, p.235)', () => {
    const t = live((s) => { s.ui.popup = 'ch/dca/mute'; s.muteNames[1] = 'Band' })
    t.btn('group|mute|1')
    expect(t.c.textContent).toContain('Band')
    t.btn('name|mute 2')
    expect(t.box.s.ui.sub).toBe('name|mute 2')
    expect(t.c.textContent).toContain('HIDE ICONS')
    t.btn('close')
    expect([t.box.s.ui.sub, t.box.s.ui.popup]).toEqual(['', 'ch/dca/mute'])
  })
  it('DYNAMICS 1CH: the encoders turn the row of the knob touched last (OM p.203)', () => {
    const t = live((s) => { s.ui.popup = 'ch/dyn/1ch' })
    expect(activeKnob(t.box.s, 1, 0)[1]).toBe('dyn1-threshold')
    t.turn('c|ch 1|dyn1-keyQ')
    expect([0, 2, 3, 9].map((c) => activeKnob(t.box.s, 1, c)[1])).toEqual(['', 'dyn1-keyQ', 'dyn1-keyFreq', 'dyn2-keyFreq'])
    t.turn('c|ch 1|dyn1-range')
    expect([0, 2, 8].map((c) => activeKnob(t.box.s, 1, c)[1])).toEqual(['dyn1-threshold', 'dyn1-attack', 'dyn2-attack'])
  })
  it('DCA / MUTE ASSIGN: SET BY SEL, the chooser, MUTE SAFE, MASTER and CLEAR ALL', () => {
    const t = at('ch/dca/dca')
    t.btn('group|dca|2')
    t.btn('by-sel|')
    t.key('sel-l-4')
    expect(t.box.s.channels[3].dca[2]).toBe(true)
    t.btn('choose|dca||0|out')
    t.btn('member|mix 2')
    expect(t.box.s.mixes[1].dca[2]).toBe(true)
    t.btn('close')
    t.btn('clear-group|dca')
    expect([t.box.s.channels[3].dca[2], t.box.s.mixes[1].dca[2]]).toEqual([false, false])
    t.btn('tab|ch/dca/mute')
    t.btn('group|mute|12')
    t.key('sel-l-5')
    expect(t.box.s.channels[4].muteSafe).toBe(true)
    t.btn('master|1')
    expect(t.box.s.muteGroups[1]).toBe(true)
  })
  it('SCREEN OPTIONS: the digital gain in OVERVIEW, the send in SENDS ON FADER (OM p.356)', () => {
    const t = live((s) => { s.prefs.gainL = 'DIGITAL GAIN'; s.prefs.sofShows = 'SEND LEVEL'; s.channels[0].dgain = -3.5; s.channels[0].sends.level[0] = -12 })
    expect(t.c.querySelector('[data-turn="l|ch 1|dgain"]')).not.toBeNull()
    expect(t.c.querySelector('[data-overview="ch 1"]')!.textContent).toContain('-3.5')
    t.key('sof-l')
    expect(t.c.querySelector('[data-window="SENDS ON FADER"]')?.textContent ?? t.c.textContent).toContain('SEND LEVEL')
    expect(t.c.textContent).toMatch(/-12\.0/)
  })
  it('INSERT / D.OUT and SIGNAL FLOW: ports and points', () => {
    const t = at('ch/ins/1ch')
    t.btn('port-out|dout 1')
    t.btn('port-pick|2')
    expect(t.box.s.patch.outputs[2]).toBe('dout 1')
    t.btn('close')
    t.btn('tab|ch/flow')
    t.btn('point|ch 1|dout|POST ON')
    t.btn('point|ch 1|ins2|PRE DYN2')
    t.btn('point|ch 1|delay|PRE EQ')
    expect(t.box.s.channels[0]).toMatchObject({ direct: { point: 'POST ON' }, insertPoint: ['PRE EQ', 'PRE DYN2'], delay: { point: 'PRE EQ' } })
  })
})

it('a project saved with a window open opens without it, and with a broken one too', () => {
  const s = createPm7State()
  Object.assign(s.ui, { popup: 'ch/zz/9', sub: 'copy|x|mix 3|' })
  s.ui.assign.dca = -1
  const back = parsePm7State(JSON.parse(JSON.stringify(s)))
  expect(back.ui).toMatchObject({ popup: '', sub: '', assign: { dca: 0 } })
})

it('the meters move in the windows and in METER', () => {
  const t = live((s) => { s.ui.popup = 'ch/flow' })
  const html = () => t.q('[data-popup]').innerHTML
  const quiet = html()
  const send = (db: number) => act(() => pm7Meters.setState({ strips: { 'ch 1': db }, points: { 'ch 1': Array<number>(9).fill(db) }, dyn1: { 'ch 1': -12 }, dyn2: {}, cue: [db, db] }))
  send(-10)
  expect(html()).not.toBe(quiet)
  t.btn('tab|ch/dyn')
  const loud = html()
  send(-50)
  expect(html()).not.toBe(loud)
})

describe('menus after the online manual', () => {
  it('CH JOB lists DCA and MUTE GROUP ASSIGN too, in the order of p.601; each opens its window', () => {
    const t = live((s) => { s.ui.popup = 'job/menu' })
    const menu = () => ['page|ch/dca/dca', 'page|ch/dca/mute', 'job|link', 'job|copy', 'job|default', 'job|move'].map((b) => t.q(`[data-btn="${b}"]`).textContent)
    expect(menu()).toEqual(['DCA GROUPASSIGN', 'MUTE GROUPASSIGN', 'CHLINK', 'CHCOPY', 'CHDEFAULT', 'CHMOVE'])
    t.btn('page|ch/dca/mute')
    expect(t.box.s.ui.popup).toBe('ch/dca/mute')
  })
  it('SCENE STORE with the overlay offsets asks with the warning of p.788', () => {
    const ask = (overlay: boolean) => { const t = live((s) => { s.ui.popup = 'store?'; s.ui.popupNum = 2700; s.ui.sc.overlay = overlay }); const text = t.c.textContent ?? ''; cleanup(); return ['Store Scene #27.00 WITH OVERLAY APPLIED?', 'offsets doubled!'].map((w) => text.includes(w)) }
    expect([ask(true), ask(false)]).toEqual([[true, true], [false, false]])
  })
  it('the mute group lamps of a strip are orange with its dimmer above −∞ (p.590)', () => {
    const lamps = (dimmer: number) => { const t = live((s) => { s.channels[0].muteGroups[0] = true; s.muteDimmer[0] = dimmer }); const n = t.c.querySelectorAll('path[fill="#f08a24"][d^="M"]').length; cleanup(); return n }
    expect([lamps(-138), lamps(-20) > 0]).toEqual([0, true])
  })
  it('DIRECT INPUT of MONITOR SOURCE SELECT has no SET BY SEL and no CLEAR ALL (p.409)', () => {
    const t = live((s) => { s.ui.popup = 'monitor/source'; s.ui.popupBay = 1 })
    t.btn('choose-in|define|0|in')
    expect(t.has('by-sel|')).toBe(true)
    t.btn('choose-in|define|0|direct')
    expect(t.has('by-sel|')).toBe(false)
  })
})

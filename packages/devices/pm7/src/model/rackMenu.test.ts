import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { gridCols } from './patchGrid'
import { turnTouch, moveFader, pressButton, pressKey, shownFader } from './panel'
import { param } from './params'
import { openPorts, outPortText, playsText } from './ports'
import { mountPlug, plugValue, stripBlock, turnPlug } from './rack'
import { activeKnob } from './screen'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const run = (s: Pm7State, ...btns: string[]) => btns.reduce((v, b) => produce(v, (d) => { pressButton(d, b) }), s)
const start = () => produce(createPm7State(), (d) => { d.selected = 'ch 1' })
/** Mounts by touch: into the INSERT 1 block A of CH 1. */
const inserted = (type: string, ver = '') => run(start(), 'rk-ins|0|0|l', 'rk-mount|ins 0 0 ch 1', `rk-pick|${type}|${ver}`, 'rk-mount-ok|', 'rk-assign-ok|')

describe('RACK&REC', () => {
  it('opens on the plug-ins of the sends and closes back from a window', () => {
    let s = run(createPm7State(), 'open|l|rack')
    expect(s.ui.popup).toBe('rack/send')
    s = run(s, 'rk-mount|rack', 'rk-pick|REV-X|', 'rk-mount-ok|', 'rk-assign-ok|')
    expect(s.rack.units[0].type).toBe('REV-X')
    s = run(s, 'rk-open|plug|0')
    expect(s.ui.popup).toBe('rack/unit')
    expect(run(s, 'close').ui.popup).toBe('rack/send')
  })
  it('the INSERT of MONITOR opens and mounts for the monitor, not for the selected channel', () => {
    const s = run(start(), 'rk-ins|0|0|l|mon a', 'rk-mount|ins 0 0 mon a', 'rk-pick|Comp276|STEREO', 'rk-mount-ok|', 'rk-assign-ok|')
    expect(s.ui.popup).toBe('ins/0/0/mon a')
    expect(Object.values(s.rack.units)[0].src).toEqual(['ins 0 0 mon a l', 'ins 0 0 mon a r'])
    expect(run(s, 'rk-ins|0|0|c|mon a c').ui.popup).toBe('ins/0/0/mon a c')
  })
  it('[PLUG-INS] opens the INSERT of the selected channel, where a plug-in is mounted', () => {
    const s = produce(start(), (d) => pressKey(d, 'sc-plugins'))
    expect(s.ui.popup).toBe('ins/0/0')
    const x = inserted('Comp276', 'STEREO')
    expect(x.rack.units[x.rack.range * 16].src[0]).toBe('ins 0 0 ch 1')
    expect(stripBlock(x, 'ch 1', 0, 0)?.kind).toBe('plug')
  })
  it('the screen encoders turn its parameters', () => {
    let s = inserted('Comp276', 'STEREO')
    const [, name] = activeKnob(s, 0, 2)
    const was = param(s, '', name)!.pos
    s = produce(s, (d) => { turnTouch(d, `l||${name}`, was > 0.5 ? -3 : 3) })
    expect(param(s, '', name)!.pos).not.toBe(was)
  })
})

describe('a GEQ on the faders', () => {
  const s0 = run(inserted('31BandGEQ'), 'rk-geq|faders|0')
  it('stands flat in the middle and follows', () => {
    const flat = shownFader(s0, 'l-1')
    let s = produce(s0, (d) => moveFader(d, 'l-1', 10))
    const g = Object.values(s.rack.geq)[0]
    expect(g.gain[0]).toBe(15)
    s = produce(s, (d) => pressKey(d, 'on-l-1'))
    expect(Object.values(s.rack.geq)[0].gain[0]).toBe(0)
    expect(shownFader(s, 'l-1')).toBe(flat)
    expect(s.channels[0].fader).toBe(s0.channels[0].fader)
  })
  it('lets go when the window closes', () => {
    const s = run(s0, 'close')
    expect(s.ui.rk.faders).toBe(-1)
    expect(shownFader(s, 'l-1')).toBe(s.channels[0].fader)
  })
})

describe('patches of the rack', () => {
  it('OUTBOARD goes into a block without DSP; its ports are chosen in its window (OM p.206-208)', () => {
    let s = run(start(), 'rk-ins|0|2|l', 'rk-mount|ins 0 2 ch 1', 'rk-tab|OUTBOARD', 'rk-pick|OUTBOARD|', 'rk-mount-ok|')
    expect(stripBlock(s, 'ch 1', 0, 2)).toEqual({ kind: 'board', at: 0, side: 0 })
    s = run(s, 'port-out|iout 0 2 ch 1', 'port-group|0', 'port-pick|4', 'close', 'port-in|board 0 0', 'port-group|0', 'port-pick|6', 'close')
    expect([s.patch.outputs[4], s.rack.boards[0].in[0], outPortText(s, 'iout 0 2 ch 1'), s.ui.popup]).toEqual(['iout 0 2 ch 1', 'OMNI 7', 'CS1:OMNI5', 'ins/0/2'])
    expect(parsePm7State(JSON.parse(JSON.stringify(s))).rack.boards).toEqual(s.rack.boards)
    expect(run(s, 'rk-mount|ins 0 2 ch 1', 'rk-pick||', 'rk-mount-ok|').rack.boards).toEqual({})
  })
  const sent = () => run(createPm7State(), 'open|l|rack', 'rk-mount|rack', 'rk-pick|REV-X|', 'rk-mount-ok|', 'rk-assign-ok|')
  it('takes a MIX as its input and gives a channel its output', () => {
    let s = run(sent(), 'port-src|plug 0 0')
    expect(openPorts(s)!.groups[0].label).toBe('MIX 1-24')
    s = run(s, 'port-pick|2', 'close', 'port-dst|plug 0 1', 'port-group|2', 'port-pick|0')
    expect(s.rack.units[0].src[0]).toBe('mix 3')
    expect(s.patch.inputs[24]).toBe('PLUG 1 R')
    expect(playsText(s, 'PLUG 1 R')).toBe('CH25A')
  })
  it('an INSERT is taken by its first free block', () => {
    const s = run(sent(), 'port-src|plug 0 0')
    const at = openPorts(s)!.groups.findIndex((g) => g.label === 'INS1 CH 1-24')
    expect(run(s, `port-group|${at}`, 'port-pick|4').rack.units[0].src[0]).toBe('ins 0 0 ch 5')
  })
  it('its ports are columns of INPUT PATCH and ports of a channel', () => {
    const s = sent()
    expect(gridCols(s, 'in').map((c) => c.id)).toContain('PLUG 1 L')
    expect(gridCols(createPm7State(), 'in').map((c) => c.id)).not.toContain('PLUG 1 L')
  })
})

describe('libraries', () => {
  it('a preset of a plug-in goes only to its own type', () => {
    let s = run(inserted('REV-X'))
    const at = s.rack.range * 16
    s = run(s, `lib|plug|${at}.0`, 'lib-store|', 'over-ok|')
    expect(s.libs.plug[0].type).toBe('REV-X')
    s = produce(s, (d) => { d.rack.units[at].params[0]['REV TIME'] = 9 })
    expect(run(s, 'lib-recall|').rack.units[at].params[0]['REV TIME']).not.toBe(9)
  })
})

describe('panels', () => {
  it('a LINK dial of the MBC4 takes the four bands along until one is at its end', () => {
    const s = produce(createPm7State(), (d) => { mountPlug(d, 0, 'MBC4', 'STEREO') })
    const gains = (x: typeof s) => ['LOW', 'LOW MID', 'HIGH MID', 'HIGH'].map((b) => plugValue(x.rack.units[0], 0, `${b} GAIN`) as number)
    const up = produce(s, (d) => turnPlug(d, 0, 0, 'LINK GAIN', 1, false))
    gains(up).forEach((v, i) => expect(v).toBeGreaterThan(gains(s)[i]))
    const top = produce(s, (d) => { for (let i = 0; i < 500; i++) turnPlug(d, 0, 0, 'LINK GAIN', 1, false) })
    expect(gains(top)[3]).toBe(12)
    expect(gains(top)[0]).toBeLessThan(12)
  })
  it('the pad of the H3000 types a value for the chosen parameter', () => {
    let s = run(inserted('H3000 Live'), 'rk-h3|2', 'rk-pad|minus', 'rk-pad|7', 'rk-pad|0', 'rk-pad|0', 'rk-pad|ENT')
    const at = Object.keys(s.rack.units).map(Number)[0]
    expect(plugValue(s.rack.units[at], 0, 'L SHIFT')).toBe(-700)
    s = run(s, 'rk-pad|up', 'rk-pad|5', 'rk-pad|CXL', 'rk-pad|ENT')
    expect(plugValue(s.rack.units[at], 0, 'L SHIFT')).toBe(-699)
  })
})

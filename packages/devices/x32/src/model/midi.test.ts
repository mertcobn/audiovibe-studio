import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { button, knob } from './assign'
import { cueBytes, dawIn, dawKey, dawFader, midiTargets, midiWanted, receive, sentByAssign } from './midi'
import { createX32State, parseX32State, type X32State } from './state'

const cue = (type: number, ch: number, p1: number, p2: number) => cueBytes({ type, ch, p1, p2 })
const withAssign = (knobs: string[], buttons: string[]) => produce(createX32State(), (d) => {
  knobs.forEach((t, i) => void (d.assign.knobs[i] = t))
  buttons.forEach((t, i) => void (d.assign.buttons[i] = t))
})

describe('MIDI of a cue (UM p72, TX > SCENES)', () => {
  it('sends nothing, a program, a controller, or a note on and off', () => {
    expect(cue(0, 1, 5, 5)).toEqual([])
    expect(cue(1, 2, 9, 0)).toEqual([[0xc1, 9]])
    expect(cue(2, 16, 7, 100)).toEqual([[0xbf, 7, 100]])
    expect(cue(3, 1, 60, 90)).toEqual([[0x90, 60, 90], [0x80, 60, 0]])
  })
})

describe('ASSIGN MIDI (UM p72, TX/RX > ASSIGN)', () => {
  it('an encoder sends its value as a controller, a note or a program', () => {
    const s = withAssign(['mcc:3:20', 'mnote:1:61', 'mpc:2'], [])
    const at = (t: string, v: number) => {
      const next = produce(s, (d) => knob(s, t).set(d, v))
      return sentByAssign(s, next)
    }
    expect(at('mcc:3:20', 64)).toEqual([[0xb2, 20, 64]])
    expect(at('mnote:1:61', 10)).toEqual([[0x90, 61, 10]])
    expect(at('mpc:2', 12)).toEqual([[0xc1, 12]])
    expect(knob(s, 'mcc:3:20')).toMatchObject({ name: 'CC20 Ch3', text: '0', min: 0, max: 127, step: 1 })
  })
  it('a push button sends 127 down and 0 up, a toggle button changes with each press', () => {
    const s = withAssign([], ['mcc:1:5:push', 'mnote:1:6:toggle', 'mpc:1:7:push'])
    const push = button(s, 'mcc:1:5:push')
    const down = produce(s, push.press)
    expect(sentByAssign(s, down)).toEqual([[0xb0, 5, 127]])
    expect(button(down, 'mcc:1:5:push').on).toBe(true)
    expect(sentByAssign(down, produce(down, push.release!))).toEqual([[0xb0, 5, 0]])
    const tog = button(s, 'mnote:1:6:toggle')
    expect(tog.release).toBeUndefined()
    const on = produce(s, tog.press)
    expect(sentByAssign(s, on)).toEqual([[0x90, 6, 127]])
    expect(sentByAssign(on, produce(on, button(on, 'mnote:1:6:toggle').press))).toEqual([[0x90, 6, 0]])
    const pc = button(s, 'mpc:1:7:push')
    const sent = produce(s, pc.press)
    expect(sentByAssign(s, sent)).toEqual([[0xc0, 7]])
    expect(sentByAssign(sent, produce(sent, pc.release!))).toEqual([])
  })
  it('shows a received command it is set to send, and keeps other ones out', () => {
    const s = withAssign(['mcc:3:20'], ['mnote:1:6:toggle'])
    const a = receive(s, [0xb2, 20, 99]).state
    expect(knob(a, 'mcc:3:20').value).toBe(99)
    expect(button(receive(s, [0x90, 6, 100]).state, 'mnote:1:6:toggle').on).toBe(true)
    expect(button(receive(receive(s, [0x90, 6, 100]).state, [0x80, 6, 64]).state, 'mnote:1:6:toggle').on).toBe(false)
    expect(receive(s, [0xb2, 21, 99]).state).toBe(s)
  })
  it('survives a save, unlike a broken target', () => {
    const s = withAssign(['mcc:3:20', 'mcc:17:20', 'mcc:1:5:push'], ['mpc:1:7:push', 'mpc:1:7:toggle', 'mcc:1:200:push'])
    const p = parseX32State(JSON.parse(JSON.stringify(s)))
    expect(p.assign.knobs.slice(0, 3)).toEqual(['mcc:3:20', 'none', 'none'])
    expect(p.assign.buttons.slice(0, 3)).toEqual(['mpc:1:7:push', 'none', 'none'])
  })
  it('offers every kind', () => {
    expect(midiTargets(true, 4, 9)).toEqual(['mcc:4:9', 'mpc:4', 'mnote:4:9'])
    expect(midiTargets(false, 4, 9)).toEqual(['mcc:4:9:push', 'mpc:4:9:push', 'mnote:4:9:push', 'mcc:4:9:toggle', 'mnote:4:9:toggle'])
  })
})

describe('scene recall by program change (UM p72, RX > SCENES)', () => {
  const on = (mi: number[]) => produce(createX32State(), (d) => mi.forEach((k) => void (d.setup.remote.midi[k] = true)))
  it('program 1-100 on channel 1 names the scene, with Scene Recall on', () => {
    expect(receive(on([4]), [0xc0, 4]).scene).toBe(4)
    expect(receive(on([]), [0xc0, 4]).scene).toBeUndefined()
    expect(receive(on([4]), [0xc1, 4]).scene).toBeUndefined()
    expect(receive(on([4]), [0xc0, 100]).scene).toBeUndefined()
  })
})

describe('when the computer’s MIDI is asked for', () => {
  it('only if something uses it, and an input is on', () => {
    const f = createX32State()
    const e = (fn: (d: X32State) => void) => midiWanted(produce(f, (d) => { fn(d as X32State) }))
    expect(midiWanted(f)).toBe(false)
    expect(e((d) => (d.setup.remote.on = true))).toBe(true)
    expect(e((d) => (d.setup.remote.midi[4] = true))).toBe(true)
    expect(e((d) => (d.assign.knobs[0] = 'mpc:1'))).toBe(true)
    expect(e((d) => (d.cues = [{ num: 100, name: '', skip: false, scene: -1, bit: -1, midi: { type: 1, ch: 1, p1: 0, p2: 0 } }]))).toBe(true)
    expect(e((d) => { d.setup.remote.on = true; d.setup.remote.midi = [false, false, false, false, true] })).toBe(false)
  })
})

describe('DAW remote on the group section (UM p73)', () => {
  const daw = (protocol: string) => produce(createX32State(), (d) => {
    d.setup.remote.on = true
    d.setup.remote.protocol = protocol
    d.ui.daw.on = true
  })
  const press = (s: X32State, kind: Parameters<typeof dawKey>[1], i: number, down = true) => dawKey(s, kind, i, down)

  it('Generic CC: SELECT notes, SOLO / MUTE / SENDS ON FADER latch, faders CC 0-7', () => {
    const s = daw('Generic CC')
    expect(press(s, 'select', 2).out).toEqual([[0x90, 66, 127]])
    expect(press(s, 'select', 2, false).out).toEqual([[0x90, 66, 0]])
    const m = press(s, 'mute', 1)
    expect(m.out).toEqual([[0xb0, 41, 127]])
    expect(m.state.ui.daw.mute[1]).toBe(true)
    expect(press(m.state, 'mute', 1, false).out).toEqual([])
    expect(press(m.state, 'mute', 1).out).toEqual([[0xb0, 41, 0]])
    expect(press(s, 'solo', 7).out).toEqual([[0xb0, 39, 127]])
    expect(press(s, 'sof', 0).out).toEqual([[0xb0, 48, 127]])
    expect(press(s, 'layer', 3).out).toEqual([[0x90, 75, 127]])
    const f = dawFader(s, 4, 1)
    expect(f.out).toEqual([[0xb0, 4, 127]])
    expect(f.state.ui.daw.fader[4]).toBe(1)
  })
  it('Mackie: buttons press and release, the DAW lights them, pitch bend moves the faders', () => {
    const s = daw('Mackie')
    expect(press(s, 'select', 0).out).toEqual([[0x90, 24, 127]])
    expect(press(s, 'solo', 0, false).out).toEqual([[0x90, 8, 0]])
    expect(press(s, 'mute', 3).out).toEqual([[0x90, 19, 127]])
    expect(press(s, 'mute', 3).state).toBe(s)
    expect(dawFader(s, 1, 1).out).toEqual([[0xe1, 0x7f, 0x7f]])
    expect(dawIn(s, [0x90, 19, 127], 0).state.ui.daw.mute[3]).toBe(true)
    expect(dawIn(s, [0x90, 25, 127], 0).state.ui.daw.select[1]).toBe(true)
    expect(dawIn(s, [0xe2, 0x7f, 0x7f], 0).state.ui.daw.fader[2]).toBe(1)
  })
  it('Mackie: the layer keys give the MUTE row banks, record, mute or transport', () => {
    let s = daw('Mackie')
    s = press(s, 'layer', 1).state
    expect(press(s, 'mute', 2).out).toEqual([[0x90, 2, 127]])
    s = press(s, 'layer', 3).state
    expect(press(s, 'mute', 3).out).toEqual([[0x90, 94, 127]])
    s = press(s, 'layer', 0).state
    expect(press(s, 'mute', 1).out).toEqual([[0x90, 47, 127]])
    expect(press(s, 'mute', 7).out).toEqual([])
  })
  it('SENDS ON FADER sends the fader touch around a move', () => {
    const s = press(daw('Mackie'), 'sof', 0).state
    expect(dawFader(s, 1, 0, 'touch').out).toEqual([[0x90, 105, 127], [0xe1, 0, 0]])
    expect(dawFader(s, 1, 0, 'release').out).toEqual([[0x90, 105, 0]])
  })
  it('HUI: zones and ports, the ping is answered, lamps and faders follow', () => {
    const s = daw('HUI')
    expect(press(s, 'mute', 5).out).toEqual([[0xb0, 0x0f, 5], [0xb0, 0x2f, 0x42]])
    expect(press(s, 'select', 5, false).out).toEqual([[0xb0, 0x0f, 5], [0xb0, 0x2f, 0x01]])
    expect(dawFader(s, 3, 1).out).toEqual([[0xb0, 3, 127], [0xb0, 0x23, 127]])
    expect(dawIn(s, [0x90, 0, 0], 0).out).toEqual([[0x90, 0, 0x7f]])
    const z = dawIn(s, [0xb0, 0x0c, 5], 0)
    expect(z.zone).toBe(5)
    expect(dawIn(s, [0xb0, 0x2c, 0x43], z.zone).state.ui.daw.solo[5]).toBe(true)
    const hi = dawIn(s, [0xb0, 3, 127], 0).state
    expect(dawIn(hi, [0xb0, 0x23, 127], 0).state.ui.daw.fader[3]).toBe(1)
  })
})

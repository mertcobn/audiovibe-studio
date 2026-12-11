// The parts of the X32 added after comparing with the user manual (UM 7.5.5, 7.6, 7.10, 7.11, 7.12):
// scribble strip names, monitor/talkback/oscillator, USB recorder, ASSIGN sets, effect and routing
// libraries.
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createX32State, parseX32State, type X32State } from './state'
import { backspace, CHARSETS, insertChar, NAME_MAX, scribbleTargets, targetName } from './names'
import { assignKnobs, assignButtons, KNOB_TARGETS, BUTTON_TARGETS, factoryAssign } from './assign'
import { loadFxPreset, loadRoutePreset, saveFxPreset, saveRoutePreset } from './scenes'
import { saveScene, recallScene } from './scenes'
import { mixGains } from './gains'
import { OSC_DESTS, oscGain, oscNode } from './osc'

describe('scribble strip names (UM 7.5.5)', () => {
  it('lists every channel, bus, matrix, main and DCA', () => {
    const t = scribbleTargets()
    expect(t).toHaveLength(48 + 16 + 2 + 6 + 8)
    expect(t[0]).toBe('ch1')
    expect(t).toContain('dca8')
    expect(targetName(createX32State(), 'dca3')).toBe('DCA3')
  })

  it('inserts at the cursor, keeps 12 characters, backspace deletes the character before the cursor', () => {
    expect(insertChar('Kik', 2, 'c')).toEqual({ name: 'Kick', cursor: 3 })
    expect(insertChar('ABCDEFGHIJKL', 12, 'M')).toEqual({ name: 'ABCDEFGHIJKL', cursor: 12 })
    expect(NAME_MAX).toBe(12)
    expect(backspace('Kick', 4)).toEqual({ name: 'Kic', cursor: 3 })
    expect(backspace('Kick', 0)).toEqual({ name: 'Kick', cursor: 0 })
    expect(CHARSETS).toHaveLength(3)
    expect(CHARSETS[0]).toContain('A')
    expect(CHARSETS[2]).toContain('7')
  })
})

describe('USB recorder and aux 7/8 (UM 5.17, 7.11)', () => {
  it('aux 7/8 play the USB player out of the box', () => {
    const s = createX32State()
    expect(s.strips[38].source).toBe('USBL')
    expect(s.strips[39].source).toBe('USBR')
    expect(s.usb.src).toEqual(['mainL', 'mainR'])
  })

  it('an older save (before the recorder) moves aux 7/8 from OFF to the USB player', () => {
    const raw = JSON.parse(JSON.stringify(createX32State())) as Record<string, unknown> & X32State
    raw.strips[38].source = 'OFF'
    raw.strips[39].source = 'OFF'
    delete (raw as Partial<X32State>).usb
    const s = parseX32State(raw)
    expect(s.strips[38].source).toBe('USBL')
    expect(s.strips[39].source).toBe('USBR')
  })

  it('a save with the recorder keeps aux 7/8 off when the user turned them off', () => {
    const raw = JSON.parse(JSON.stringify(createX32State()))
    raw.strips[38].source = 'OFF'
    expect(parseX32State(raw).strips[38].source).toBe('OFF')
  })
})

describe('oscillator (UM 7.10.3)', () => {
  it('plays its level into the picked bus, only while on', () => {
    const s = createX32State()
    expect(OSC_DESTS).toContain('bus1')
    expect(OSC_DESTS).toContain('mainLR')
    expect(oscGain(s)).toBe(0)
    const on = produce(s, (d) => {
      d.osc.on = true
      d.osc.level = -20
    })
    expect(oscGain(on)).toBeCloseTo(0.1, 5)
    expect(oscNode('bus3')).toEqual([50])
    expect(oscNode('mainLR')).toEqual([64, 65])
    expect(oscNode('mtx1')).toEqual([67])
  })
})

describe('monitor solo modes (UM 7.10.1)', () => {
  it('channel solo AFL follows the fader and pan; PFL does not', () => {
    const s = produce(createX32State(), (d) => {
      d.strips[0].solo = true
      d.strips[0].fader = -20
    })
    expect(mixGains(s).strips[0].solo).toBeCloseTo(Math.SQRT1_2, 5)
    const afl = produce(s, (d) => void (d.setup.soloAfl = true))
    expect(mixGains(afl).strips[0].solo).toBeCloseTo(0.1 * Math.SQRT1_2, 5)
  })
})

describe('ASSIGN sets (UM 7.12)', () => {
  it('factory sets are what the console had before (FX, buses, matrices)', () => {
    const s = createX32State()
    expect({ knobs: s.assign.knobs, buttons: s.assign.buttons }).toEqual(factoryAssign())
    expect(assignKnobs(s, 0).map((k) => k.name)[0]).toMatch(/^FX1/)
    expect(assignKnobs(s, 1)[0].name).toBe('Bus1 lvl')
    expect(assignButtons(s, 2)[7].name).toBe('Talk A')
  })

  it('a knob or button can be given another target', () => {
    const s = produce(createX32State(), (d) => {
      d.assign.knobs[0] = 'ch5lvl'
      d.assign.buttons[0] = 'ch5mute'
    })
    expect(KNOB_TARGETS).toContain('ch5lvl')
    expect(BUTTON_TARGETS).toContain('ch5mute')
    const k = assignKnobs(s, 0)[0]
    const next = produce(s, (d) => k.set(d, -10))
    expect(next.strips[4].fader).toBe(-10)
    const b = assignButtons(s, 0)[0]
    expect(produce(s, b.press).strips[4].mute).toBe(true)
  })

  it('unknown targets read back as none', () => {
    const raw = JSON.parse(JSON.stringify(createX32State()))
    raw.assign.knobs[3] = 'nonsense'
    expect(parseX32State(raw).assign.knobs[3]).toBe('none')
  })
})

describe('effect and routing libraries (UM 7.6.2, 7.6.3)', () => {
  it('saves and loads an effect slot preset', () => {
    let s = produce(createX32State(), (d) => {
      d.fx[0].params[1] = 4.2
    })
    s = produce(s, (d) => saveFxPreset(d, 0, 0))
    expect(s.libFx[0]?.name).toBeTruthy()
    s = produce(s, (d) => loadFxPreset(d, 0, 2))
    expect(s.fx[2].type).toBe(s.fx[0].type)
    expect(s.fx[2].params[1]).toBe(4.2)
  })

  it('saves and loads the routing', () => {
    let s = produce(createX32State(), (d) => void (d.routing.out[0] = 'mainC'))
    s = produce(s, (d) => saveRoutePreset(d, 1))
    s = produce(s, (d) => void (d.routing.out[0] = 'off'))
    s = produce(s, (d) => loadRoutePreset(d, 1))
    expect(s.routing.out[0]).toBe('mainC')
  })

  it('scenes do not carry the libraries', () => {
    let s = produce(createX32State(), (d) => saveRoutePreset(d, 0))
    s = saveScene(s, 0, 'a')
    s = produce(s, (d) => void (d.libRoute[0] = null))
    s = recallScene(s, 0)
    expect(s.libRoute[0]).toBeNull()
  })
})

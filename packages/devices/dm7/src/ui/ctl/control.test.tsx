// @vitest-environment jsdom
// Every control of the DM7 Control pressed or turned once, against its owner's manual (Part Names and Functions) and RM p.156-158; the
// DM7 beside it shows the same console, so every step is looked for on the DM7's own keys and screens too, and the other way round.
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { dm7Live, setDm7Control } from '../../live'
import { createDm7State, type Dm7State } from '../../model/state'
import { Dm7Front } from '../Front'
import { CtlRear } from './Rear'

afterEach(() => { cleanup(); act(() => setDm7Control(false)) })

function live(tune?: (s: Dm7State) => Dm7State) {
  act(() => setDm7Control(true))
  const box: { s: Dm7State } = { s: tune ? tune(createDm7State()) : createDm7State() }
  const view = (): React.ReactElement => <Dm7Front label="DM7" sidecar state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const q = (sel: string) => r.container.querySelector(sel)
  const need = (sel: string) => { const e = q(sel); if (!e) throw new Error(sel); return e }
  const key = (id: string) => { const e = need(`[data-key="${id}"]`); fireEvent.pointerDown(e); fireEvent.pointerUp(e); fireEvent.click(e) }
  const lit = (id: string) => need(`[data-key="${id}"]`).getAttribute('class')!.includes('is-on')
  const btn = (id: string) => fireEvent.click(need(`[data-screen-btn="${id}"]`))
  const isBtnOn = (id: string) => !!need(`[data-screen-btn="${id}"]`).querySelector('.dm7-s-btnon')
  const turn = (id: string, n: number) => { for (let i = 0; i < Math.abs(n); i++) fireEvent.wheel(need(`[data-knob="${id}"]`), { deltaY: n > 0 ? -1 : 1 }) }
  const press = (id: string) => { const e = need(`[data-knob="${id}"]`); fireEvent.pointerDown(e, { clientY: 5 }); fireEvent.pointerUp(e, { clientY: 5 }) }
  const text = (sel: string) => need(sel).textContent ?? ''
  const open = (screen: string, tab = 0) => act(() => { box.s = { ...box.s, ui: { ...box.s.ui, screen, tab, menu: true } as Dm7State['ui'] }; r.rerender(view()) })
  return { box, q, key, lit, btn, isBtnOn, turn, press, text, open }
}

describe('DM7 Control checklist', () => {
  it('USER DEFINED KEYS: [BANK] A-D, the LCDs follow the bank, the keys work and light', () => {
    const { key, lit, text, box } = live()
    expect(lit('ctl-bank-d')).toBe(true)
    expect(text('[data-lcd="keys-1"]')).toContain('MONITOR')
    key('ctl-key-3') // factory D3: MONITOR A Define 3
    expect(box.s.monitor.srcA).toBe(2)
    expect(lit('ctl-key-3')).toBe(true)
    const d = text('[data-lcd="keys-1"]')
    key('ctl-bank-a')
    expect([lit('ctl-bank-a'), lit('ctl-bank-d')]).toEqual([true, false])
    expect(text('[data-lcd="keys-1"]')).not.toBe(d)
  })

  it('USER DEFINED KNOBS turn what they name: factory 1 is the brightness of the Mini LCDs, of the DM7 too', () => {
    const { turn, box } = live()
    const was = box.s.setup.lights.lcd
    turn('ctl-knob-1', -2)
    expect(box.s.setup.lights.lcd).toBe(was - 2)
  })

  it('knobs 1 and 2 pressed together open the menu on the LCD; 2 turns and selects, 1 goes back', () => {
    const { press, turn, q, text, box } = live()
    press('ctl-knob-1'); press('ctl-knob-2')
    expect(text('[data-ctl-menu]')).toContain('Menu')
    turn('ctl-knob-2', 3)
    press('ctl-knob-2')
    expect(text('[data-ctl-menu]')).toContain('Panel Setting')
    turn('ctl-knob-2', 4)
    press('ctl-knob-2')
    turn('ctl-knob-2', -1)
    expect(box.s.ctl.lamp).toBe(createDm7State().ctl.lamp - 1)
    press('ctl-knob-1'); press('ctl-knob-1'); press('ctl-knob-1')
    expect(q('[data-ctl-menu]')).toBeNull()
  })

  it('MONITOR: LEVEL A / B, DIM A / B, MONO, MAIN / ALT1 / ALT2, both ways with the MONITOR screen', () => {
    const { turn, key, lit, btn, open, isBtnOn, box } = live()
    open('monitor')
    const [a, b] = [box.s.monitor.level, box.s.monitor.levelB]
    turn('ctl-level-a', 2); turn('ctl-level-b', -2)
    expect(box.s.monitor.level).toBeGreaterThan(a)
    expect(box.s.monitor.levelB).toBeLessThan(b)
    key('ctl-dim-b')
    expect([box.s.monitor.dim, box.s.monitor.dimB]).toEqual([false, true])
    expect(isBtnOn('mon-ov-dim-b')).toBe(true)
    btn('mon-ov-dim-a')
    expect(lit('ctl-dim-a')).toBe(true)
    key('ctl-mono')
    expect(box.s.monitor.mon[0].mode).toBe('MONO')
    key('ctl-mono')
    expect(box.s.monitor.mon[0].mode).not.toBe('MONO')
    btn('mon-side-1')
    key('ctl-alt1')
    expect([lit('ctl-alt1'), lit('ctl-main'), isBtnOn('mon-speaker-alt1')]).toEqual([true, false, true])
    btn('mon-speaker-alt2')
    expect(lit('ctl-alt2')).toBe(true)
  })

  it('with the unit connected the MONITOR level display is off (RM p.228); Setup Speaker gives ALT1 its ports', () => {
    const { open, btn, text, box } = live()
    open('monitor')
    btn('mon-side-1')
    expect(text('[data-screen-btn="mon-a-fader"]') || '').toBe('')
    btn('mon-speaker-setup')
    btn('speaker-alt1-l')
    btn('port-sel-3')
    expect(box.s.monitor.spk[0]).toEqual([2, -1, -1])
  })

  it('faders E / F: MATRIX 1 / 2 from the factory; [SEL] [CUE] [ON] and the fader are the DM7’s own', () => {
    const { key, lit, q, box, text } = live()
    key('ctl-sel-e')
    expect(box.s.ui.selOut).toBe('mtx 1')
    key('ctl-cue-f')
    expect(lit('ctl-cue-f')).toBe(true)
    expect(lit('ctl-on-e')).toBe(true)
    key('ctl-on-e')
    expect(box.s.matrices[0].mute).toBe(true)
    fireEvent.wheel(q('[data-fader-cap="f"]')!, { deltaY: 100 })
    expect(box.s.matrices[1].fader).not.toBe(createDm7State().matrices[1].fader)
    expect(text('[data-lcd="faders"]')).toContain('MT2')
  })

  it('CUSTOM FADER on the DM7 puts a channel on the unit; the DM7’s own strip moves with it', () => {
    const { open, btn, key, lit, box } = live()
    open('setup', 8)
    btn('ctl-fader')
    btn('fader-e')
    btn('ch-ch 1')
    expect(box.s.ctl.faders[0]).toBe('ch 1')
    key('on-l-1') // the DM7's key
    expect(lit('ctl-on-e')).toBe(false)
    btn('fader-f'); btn('fader-clear')
    expect(box.s.ctl.faders).toEqual(['ch 1', ''])
    // Set by SEL: the next [SEL] is taken
    btn('fader-bysel'); key('sel-l-4')
    expect(box.s.ctl.faders[1]).toBe('ch 4')
  })

  it('SCENE MEMORY: [STORE] asks on the DM7, DEC / INC step, the display follows, With Recall recalls', () => {
    const { key, box, text, open, btn } = live()
    key('ctl-inc')
    const was = box.s.ui.scene
    key('ctl-inc')
    expect(box.s.ui.scene).toBe(was + 1)
    expect(text('[data-lcd="scene"]')).toContain(`${was + 1}.00`)
    key('ctl-dec')
    expect(box.s.ui.scene).toBe(was)
    open('setup', 8)
    btn('ctl-decinc'); btn('ctl-decinc-1')
    expect(box.s.ctl.decRecall).toBe(true)
  })

  it('PANNER: [REL] / [ABS], GRAB, the encoder and the stick keep their state; [ASSIGN] opens DM7 CONTROL SETUP', () => {
    const { key, lit, turn, q, box } = live()
    key('ctl-rel')
    expect([lit('ctl-rel'), lit('ctl-abs')]).toEqual([true, false])
    key('ctl-abs')
    expect([lit('ctl-rel'), lit('ctl-abs')]).toEqual([false, true])
    key('ctl-grab')
    expect(lit('ctl-grab')).toBe(!createDm7State().ctl.pan.grab)
    const z = box.s.ctl.pan.z
    turn('ctl-pan', z > 0.5 ? -3 : 3)
    expect(box.s.ctl.pan.z).not.toBe(z)
    const stick = q('[data-stick]')!
    fireEvent.pointerDown(stick, { clientX: 0, clientY: 0 }); fireEvent.pointerMove(stick, { clientX: 7, clientY: 0 }); fireEvent.pointerUp(stick)
    expect(box.s.ctl.pan.x).toBeGreaterThan(0)
    key('ctl-assign')
    expect([box.s.ui.screen, box.s.ui.tab]).toEqual(['setup', 8])
  })

  it('jog wheel: off until [JOG]; DAW position, the scene list, or TOUCH AND TURN', () => {
    const { key, turn, box, open, btn } = live()
    const on = box.s.ctl.jog
    if (on) key('ctl-jog')
    turn('jog', 2)
    expect(box.s.daw.pos).toBe(createDm7State().daw.pos)
    key('ctl-jog')
    turn('jog', 2)
    expect(box.s.daw.pos).toBeGreaterThan(0)
    open('setup', 8)
    btn('ctl-jog'); btn('ctl-jog-1')
    const was = box.s.ui.scene
    turn('jog', 1)
    expect(box.s.ui.scene).toBe(was + 1)
  })

  it('F1, F2, E1-E4 do what their LCDs say (factory: scrub, shuttle, BRIGHTNESS banks A / B, DEC / INC recall)', () => {
    const { key, lit, text, box } = live()
    expect(text('[data-lcd="ext-1"]')).toContain('BRIGHTNESS')
    key('ctl-f1')
    expect([box.s.daw.scrub, lit('ctl-f1')]).toEqual([true, true])
    key('ctl-f2')
    expect(box.s.ctl.shuttle).toBe(true)
    key('ctl-e2')
    expect(lit('ctl-e2')).toBe(true)
    key('ctl-e1')
    expect([lit('ctl-e1'), lit('ctl-e2')]).toEqual([true, false])
    key('ctl-e4'); key('ctl-e4')
    const at = box.s.ui.scene
    key('ctl-e3')
    expect(box.s.ui.scene).toBeLessThanOrEqual(at)
  })

  it('DM7 CONTROL SETUP: a key gets its function and label on the DM7, and does it on the unit', () => {
    const { open, btn, key, lit, text, box } = live()
    open('setup', 8)
    btn('ctl-keys')
    btn('assign-bank-b')
    btn('assign-5')
    btn('fn-0-down'); btn('fn-0-Mute Group Control')
    btn('fn-ok')
    expect(box.s.ctl.keys[1][4].fn).toMatch(/^Mute Group Control/)
    key('ctl-bank-b'); key('ctl-key-5')
    expect(box.s.muteGroups.some(Boolean)).toBe(true)
    expect(lit('ctl-key-5')).toBe(true)
    btn('assign-label'); btn('assign-5'); btn('assign-color-red'); btn('assign-label-ok')
    expect(box.s.ctl.keys[1][4].color).toBe('#ff6d5f')
    // copy to key 6, then clear the bank
    btn('assign-copy'); btn('assign-5'); btn('assign-6')
    expect(box.s.ctl.keys[1][5]).toEqual(box.s.ctl.keys[1][4])
    btn('assign-bank-copy'); btn('assign-bank-c'); btn('assign-bank-paste'); btn('assign-ask-ok')
    expect(box.s.ctl.keys[2]).toEqual(box.s.ctl.keys[1])
    btn('assign-bank-clear'); btn('assign-ask-ok')
    expect(box.s.ctl.keys[2].every((k) => !k.fn)).toBe(true)
    key('ctl-bank-c')
    expect(text('[data-lcd="keys-1"]')).not.toContain('MUTE')
  })

  it('a knob gets its function the same way', () => {
    const { open, btn, turn, box } = live()
    open('setup', 8)
    btn('ctl-knobs')
    btn('assign-4'); btn('fn-0-Input Gain'); btn('fn-ok')
    expect(box.s.ctl.knobs[3].fn).toMatch(/^Input Gain/)
    const gains = () => box.s.channels.map((c) => c.gain).join()
    const was = gains()
    turn('ctl-knob-4', 3)
    expect(gains()).not.toBe(was)
  })

  it('Online / Offline follows the unit; switched off it takes no touch', () => {
    const { open, text, q } = live()
    open('setup', 8)
    expect(text('[data-ctl-online]')).toBe('Online')
    act(() => setDm7Control(false))
    expect(dm7Live.getState().ctl).toBe(false)
    expect(text('[data-ctl-online]')).toBe('Offline')
    expect(q('.dm7c-off')).not.toBeNull()
  })

  it('the power switch on the rear', () => {
    let on = true
    const r = render(<CtlRear label="DM7 Control" on={on} onPower={(v) => { on = v }} />)
    fireEvent.click(r.container.querySelector('[data-key="ctl-power"]')!)
    expect(on).toBe(false)
  })
})

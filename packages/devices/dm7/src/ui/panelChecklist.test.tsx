// @vitest-environment jsdom
// Every control on the DM7's top panel pressed once, against what the Yamaha DM7 Reference Manual says it does
// (Part Names & Functions › Top Panel; Basic Operations on the Top Panel; Using the Faders to Adjust the Sends;
// ST Mode and LCR Mode). One `it` per control group; the manual's wording is quoted in each title.
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createDm7State, type Dm7State } from '../model/state'
import { dm7Meters } from '../meters'
import { Dm7Front, faderY } from './Front'

afterEach(cleanup)

function live() {
  const box: { s: Dm7State } = { s: createDm7State() }
  const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
  const r = render(view())
  const c = r.container
  const q = (sel: string) => c.querySelector(sel)
  const key = (id: string) => fireEvent.click(q(`[data-key="${id}"]`)!)
  const lit = (id: string) => q(`[data-key="${id}"]`)!.getAttribute('class')!.includes('is-on')
  const btn = (id: string) => fireEvent.click(q(`[data-screen-btn="${id}"]`)!)
  /** what each bay's screen shows: the screen ids in drawing order (bay L first) */
  const screens = () => [...c.querySelectorAll('[data-screen-id]')].map((e) => e.getAttribute('data-screen-id'))
  return { box, c, q, key, lit, btn, screens }
}

describe('DM7 top panel checklist (Reference Manual, Top Panel)', () => {
  it('b [HOME]: "recall and toggle between the OVERVIEW screen and SELECTED CHANNEL VIEW screen", per bay', () => {
    const { box, key, screens } = live()
    expect(screens()).toEqual(['overview', 'selected', 'utility'])
    key('home-l')
    expect(screens()).toEqual(['selected', 'selected', 'utility'])
    key('home-l')
    key('home-r')
    expect(screens()).toEqual(['overview', 'overview', 'utility'])
    key('home-r')
    expect(screens()).toEqual(['overview', 'selected', 'utility'])
    // a menu window open on bay C closes
    box.s = { ...box.s }
    const t = live()
    fireEvent.click(t.q('[data-screen-btn="tool-menu"]')!)
    expect(t.box.s.ui.menu).toBe(true)
    t.key('home-r')
    expect(t.box.s.ui.menu).toBe(false)
  })

  it('c [FADER BANK]: "switches fader assignments on the panel"; each bay has its own IN / OUT / DCA / CUSTOM', () => {
    const { box, key, lit } = live()
    key('bank-l-out')
    expect([lit('bank-l-out'), lit('bank-r-in')]).toEqual([true, true])
    key('on-l-1')
    expect(box.s.mixes[0].mute).toBe(true) // bay L: MIX 1-12
    key('on-c-1')
    expect(box.s.channels[12].mute).toBe(true) // bay C still IN: CH 13
    key('bank-r-dca')
    key('on-c-2')
    expect(box.s.dcas[13].mute).toBe(true) // bay C: DCA 13-24
    key('bank-l-in')
    expect(lit('bank-l-in')).toBe(true)
  })

  it('d [SENDS ON FADER]: the mode and its screen; the bus select buttons pick the bus, the selected one again cues it; × leaves', () => {
    const { box, c, q, key, lit, btn } = live()
    key('sof-l')
    expect(box.s.ui.sof).toBe(0)
    expect(lit('sof-l')).toBe(true)
    expect(q('[data-panel-screen="sof"]')).not.toBeNull()
    btn('sof-mix-3')
    expect(box.s.ui.sof).toBe(2)
    // faders and [ON] keys now show the sends to MIX 3
    key('on-l-1')
    expect(box.s.channels[0].sends[2].on).toBe(!createDm7State().channels[0].sends[2].on)
    const cap = () => c.querySelector('[data-fader-cap="l-2"]')!
    fireEvent.pointerDown(cap(), { clientY: faderY(box.s.channels[1].sends[2].level), pointerId: 1, button: 0 })
    fireEvent.pointerMove(cap(), { clientY: faderY(0), pointerId: 1 })
    fireEvent.pointerUp(cap(), { pointerId: 1 })
    expect(box.s.channels[1].sends[2].level).toBeCloseTo(0, 0)
    expect(box.s.channels[1].fader).toBe(createDm7State().channels[1].fader)
    btn('sof-mix-3')
    expect(box.s.ui.cueOut).toBe('mix 3') // NOTE in the manual: cue monitor on the selected bus
    btn('sof-close')
    expect(box.s.ui.sof).toBe(-1)
    expect(q('[data-panel-screen="sof"]')).toBeNull()
    key('sof-r') // it comes back on the bus used last
    expect(box.s.ui.sof).toBe(2)
    key('sof-r')
    expect(box.s.ui.sof).toBe(-1)
  })

  it('e [ENCODER MODE]: "displays the screen for switching the functions of the encoders": Screen or Channel Encoder', () => {
    const { box, c, q, key, btn } = live()
    key('encoder-l')
    expect(q('[data-panel-screen="enc"]')).not.toBeNull()
    btn('enc-pan')
    fireEvent.wheel(c.querySelector('[data-knob="l-1"]')!, { deltaY: -100 })
    expect(box.s.channels[0].pan).toBe(1)
    btn('enc-dgain')
    fireEvent.wheel(c.querySelector('[data-knob="l-1"]')!, { deltaY: -100 })
    expect(box.s.channels[0].dgain).toBe(0.5)
    btn('enc-screen') // the encoders turn the touched parameter (here A.Gain, the default)
    const g = box.s.channels[box.s.ui.selected].gain
    fireEvent.wheel(c.querySelector('[data-knob="l-5"]')!, { deltaY: -100 })
    expect(box.s.channels[box.s.ui.selected].gain).toBe(g + 1)
    btn('enc-gain')
    btn('enc-close')
    expect(q('[data-panel-screen="enc"]')).toBeNull()
    fireEvent.wheel(c.querySelector('[data-knob="l-2"]')!, { deltaY: -100 })
    expect(box.s.channels[1].gain).toBe(createDm7State().channels[1].gain + 1)
  })

  it('f channel strips: SEL selects, CUE cues, ON switches, the fader moves from its cap, the encoder turns', () => {
    const { box, c, key, lit } = live()
    for (const [id, ch] of [['l-1', 0], ['l-12', 11], ['c-1', 12], ['c-12', 23]] as const) {
      key(`sel-${id}`)
      expect(box.s.ui.selected).toBe(ch)
      expect(lit(`sel-${id}`)).toBe(true)
      key(`cue-${id}`)
      expect(box.s.ui.cue).toBe(ch)
      key(`cue-${id}`)
      key(`on-${id}`)
      expect(box.s.channels[ch].mute).toBe(true)
      const cap = () => c.querySelector(`[data-fader-cap="${id}"]`)!
      fireEvent.pointerDown(cap(), { clientY: faderY(box.s.channels[ch].fader), pointerId: 1, button: 0 })
      fireEvent.pointerMove(cap(), { clientY: faderY(-10), pointerId: 1 })
      fireEvent.pointerUp(cap(), { pointerId: 1 })
      expect(box.s.channels[ch].fader).toBeCloseTo(-10, 0)
    }
  })

  it('j Main section A-D: "STEREO A and STEREO B are assigned to channel C and D"; CUE, ON and fader work on all four', () => {
    const { box, c, key, lit } = live()
    key('on-r-3')
    expect(box.s.stereo.mute).toBe(true)
    key('on-r-4')
    expect(box.s.mono.mute).toBe(true)
    key('on-r-1')
    expect(box.s.mixes[0].mute).toBe(true)
    for (let i = 1; i <= 4; i++) {
      key(`cue-r-${i}`)
      expect(lit(`cue-r-${i}`)).toBe(true)
    }
    const cap = () => c.querySelector('[data-fader-cap="r-3"]')!
    fireEvent.pointerDown(cap(), { clientY: faderY(box.s.stereo.fader), pointerId: 1, button: 0 })
    fireEvent.pointerMove(cap(), { clientY: faderY(-5), pointerId: 1 })
    expect(box.s.stereo.fader).toBeCloseTo(-5, 0)
  })

  it('[SEL] on OUT, DCA and main strips selects that output: lit, and the SELECTED CHANNEL VIEW shows it', () => {
    const { box, c, key, lit, btn } = live()
    key('sel-r-3')
    expect(box.s.ui.selOut).toBe('st')
    expect(lit('sel-r-3')).toBe(true)
    expect(lit('sel-l-1')).toBe(false)
    expect(c.querySelector('[data-bus-view="st"]')).not.toBeNull()
    btn('bus-on')
    expect(box.s.stereo.mute).toBe(true)
    key('sel-r-4')
    btn('bus-path-mono')
    expect(box.s.mono.monoSum).toBe(true)
    key('bank-l-out')
    key('sel-l-5')
    expect(box.s.ui.selOut).toBe('mix 5')
    btn('bus-stb')
    expect(box.s.mixes[4].toStereoB).toBe(true)
    key('bank-r-dca')
    key('sel-c-2')
    expect(box.s.ui.selOut).toBe('dca 14')
    key('bank-l-in')
    key('sel-l-1') // a channel's SEL goes back to the channel
    expect(box.s.ui.selOut).toBe('')
    expect(c.querySelector('[data-bus-view]')).toBeNull()
  })

  it('CHANNEL PAIR (Shortcuts): hold [SEL] of a channel, press its neighbour\'s [SEL]; the pair moves together', () => {
    const { box, q, key } = live()
    fireEvent.pointerDown(q('[data-key="sel-l-1"]')!)
    key('sel-l-2')
    fireEvent.pointerUp(q('[data-key="sel-l-1"]')!)
    expect(box.s.chPair[0]).toBe(true)
    key('on-l-1')
    expect(box.s.channels[1].mute).toBe(true)
    key('sel-l-3') // a plain press still selects
    expect(box.s.ui.selected).toBe(2)
    fireEvent.pointerDown(q('[data-key="sel-l-2"]')!)
    key('sel-l-3') // CH 2 / CH 3 are not a pair position: no pair, CH 3 selected
    fireEvent.pointerUp(q('[data-key="sel-l-2"]')!)
    expect(box.s.chPair[1]).toBe(false)
    fireEvent.pointerDown(q('[data-key="sel-l-2"]')!)
    key('sel-l-1') // undone
    fireEvent.pointerUp(q('[data-key="sel-l-2"]')!)
    expect(box.s.chPair[0]).toBe(false)
  })

  it('g [TOUCH AND TURN]: "controls the parameter of the knob selected via the touch screens"', () => {
    const { box, c } = live()
    const g = box.s.channels[0].gain
    fireEvent.wheel(c.querySelector('[data-knob="tt-l"]')!, { deltaY: -100 })
    fireEvent.wheel(c.querySelector('[data-knob="tt-r"]')!, { deltaY: -100 })
    expect(box.s.channels[0].gain).toBe(g + 2)
  })

  it('h [SHIFT] lights while held', () => {
    const { q, lit } = live()
    fireEvent.pointerDown(q('[data-key="shift-l"]')!)
    expect(lit('shift-l')).toBe(true)
    fireEvent.pointerUp(q('[data-key="shift-l"]')!)
    expect(lit('shift-l')).toBe(false)
  })

  it('i [USER DEFINED KEYS]: the factory assignments do what their displays say', () => {
    const { box, key } = live()
    key('udk-l-3') // IN 25-36 to bay L
    expect(box.s.ui.layerL).toBe(2)
    key('udk-l-4') // IN 37-48 to bay C
    expect(box.s.ui.layerC).toBe(3)
    key('udk-r-1') // SENDS ON FADER MIX 1
    expect(box.s.ui.sof).toBe(0)
    key('udk-r-2') // SENDS ON FADER MIX 2
    expect(box.s.ui.sof).toBe(1)
    key('udk-r-3') // TALKBACK
    expect(box.s.ui.talkback).toBe(true)
    key('udk-r-4') // MUTE 1
    expect(box.s.muteGroups[0]).toBe(true)
    key('udk-r-6') // SCENE INC
    key('udk-r-6')
    key('udk-r-5') // SCENE DEC
    expect(box.s.ui.scene).toBe(1)
  })
})

// The 7" UTILITY screen (Reference Manual, UTILITY Screen; Yamaha DM7 training video #2, 10:19: "When you press
// Home at the top-right, it shows the time, Main output level meters and a menu").
describe('DM7 UTILITY screen (Reference Manual, UTILITY Screen)', () => {
  const touch = (c: HTMLElement, id: string) => fireEvent.click(c.querySelector(`[data-touch="${id}"]`)!)
  const page = (c: HTMLElement) => c.querySelector('[data-util-page]')?.getAttribute('data-util-page') ?? 'udk'

  it('b HOME button shows the status display and the menu; d-f open USER DEFINED KEYS, MONITOR and SCENE LIST', () => {
    const { c, box } = live()
    expect(page(c)).toBe('udk')
    touch(c, 'ut-home')
    expect(page(c)).toBe('home')
    for (const id of ['udk', 'monitor', 'scenes', 'assist', 'saveload', 'loudness', 'system', 'manual']) expect(c.querySelector(`[data-touch="ut-menu-${id}"]`)).not.toBeNull()
    touch(c, 'ut-menu-monitor')
    expect(page(c)).toBe('monitor')
    touch(c, 'ut-home')
    touch(c, 'ut-menu-scenes')
    expect(page(c)).toBe('scenes')
    touch(c, 'ut-home')
    touch(c, 'ut-menu-udk')
    expect(box.s.ui.util).toBe('udk')
    expect(c.querySelector('[data-touch="ut-key-1"]')).not.toBeNull()
  })

  it('c status display: OSC and TB light while the oscillator and talkback are on', () => {
    const { c, key, box } = live()
    touch(c, 'ut-home')
    expect(c.querySelector('[data-util-flag="TB"]')).toBeNull()
    key('udk-r-3') // TALKBACK
    expect(box.s.ui.talkback).toBe(true)
    expect(c.querySelector('[data-util-flag="TB"]')).not.toBeNull()
  })

  it('MONITOR screen: Output switches monitor out on/off (main strip B [ON] too), the MONITOR fader level steps', () => {
    const { c, box, key, lit } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-monitor')
    expect(box.s.monitor.out).toBe(true)
    touch(c, 'ut-mon-out')
    expect(box.s.monitor.out).toBe(false)
    expect(lit('on-r-2')).toBe(false)
    key('on-r-2')
    expect(box.s.monitor.out).toBe(true)
    const before = box.s.monitor.level
    touch(c, 'ut-mon-up')
    expect(box.s.monitor.level).toBe(before + 1)
  })

  it('SCENE LIST screen: Store names and stores, Inc / Dec move the selection, Recall recalls it, Update overwrites the current one', () => {
    const { c, box } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-scenes')
    touch(c, 'ut-scene-inc')
    expect(box.s.ui.scene).toBe(1)
    touch(c, 'ut-scene-store')
    expect(box.s.ui.kbdOn).toBe(true)
    expect(box.s.ui.kbdFor).toBe('scene')
    fireEvent.click(c.querySelector('[data-touch="kbd-OK"]') ?? c.querySelector('[data-screen-btn="kbd-OK"]')!)
    fireEvent.click(c.querySelector('[data-screen-btn="ask-ok"]')!)
    expect(box.s.scenes.map((e) => e.no)).toEqual([1])
    expect(box.s.ui.sceneCur).toBe(1)
    touch(c, 'ut-scene-dec')
    expect(box.s.ui.scene).toBe(1)
    touch(c, 'ut-scene-inc')
    expect(box.s.ui.scene).toBe(2)
    touch(c, 'ut-scene-1')
    touch(c, 'ut-scene-recall')
    expect(box.s.ui.sceneCur).toBe(1)
  })

  it('SCENE LIST with [SHIFT] held: Update, Dec, Inc and Recall read Undo Update, Undo Delete, Delete and Undo Recall', () => {
    const { c, box, q } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-scenes')
    touch(c, 'ut-scene-inc')
    touch(c, 'ut-scene-store')
    fireEvent.click(c.querySelector('[data-touch="kbd-OK"]') ?? c.querySelector('[data-screen-btn="kbd-OK"]')!)
    fireEvent.click(c.querySelector('[data-screen-btn="ask-ok"]')!)
    expect(box.s.scenes.map((e) => e.no)).toEqual([1])
    fireEvent.pointerDown(q('[data-key="shift-l"]')!)
    expect(c.querySelector('[data-touch="ut-scene-update"]')).toBeNull()
    touch(c, 'ut-scene-delete')
    expect(box.s.scenes).toEqual([])
    touch(c, 'ut-scene-undo-delete')
    expect(box.s.scenes.map((e) => e.no)).toEqual([1])
    fireEvent.pointerUp(q('[data-key="shift-l"]')!)
    expect(c.querySelector('[data-touch="ut-scene-update"]')).not.toBeNull()
  })

  it('MONITOR: A and B are two monitors, each with its own Source Select (DEFINE 1-8), Output and level', () => {
    const { c, box } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-monitor')
    expect(box.s.monitor.sel).toBe('A')
    touch(c, 'ut-mon-src-3')
    expect(box.s.monitor.srcA).toBe(2)
    touch(c, 'ut-mon-b')
    expect(box.s.monitor.sel).toBe('B')
    touch(c, 'ut-mon-src-5')
    expect(box.s.monitor.srcB).toBe(4)
    expect(box.s.monitor.srcA).toBe(2)
    const a = box.s.monitor.level
    touch(c, 'ut-mon-up')
    expect(box.s.monitor.levelB).toBe(-19)
    expect(box.s.monitor.level).toBe(a)
    touch(c, 'ut-mon-out')
    expect(box.s.monitor.outB).toBe(false)
    expect(box.s.monitor.out).toBe(true)
  })

  it('ASSIST › HA: channels are assigned by touch or by [SEL] with Set by SEL; Target and Max Gain step; Apply needs Enable', () => {
    const { c, box, key } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-assist')
    expect(box.s.assist.target).toBe(-18)
    expect(box.s.assist.maxGain).toBe(40)
    touch(c, 'ut-assist-ch-2')
    expect(box.s.assist.ha[1]).toBe(true)
    touch(c, 'ut-assist-bysel')
    key('sel-l-3')
    expect(box.s.assist.ha[2]).toBe(true)
    touch(c, 'ut-assist-target-up')
    expect(box.s.assist.target).toBe(-17)
    touch(c, 'ut-assist-maxgain-down')
    expect(box.s.assist.maxGain).toBe(39)
    const g = box.s.channels[1].gain
    touch(c, 'ut-assist-apply') // HA Assist not enabled: nothing changes
    expect(box.s.channels[1].gain).toBe(g)
    touch(c, 'ut-assist-enable')
    expect(box.s.assist.on).toBe(true)
  })

  it('ASSIST › Comp and Fader tabs: channels assigned (Fader by group 1-4), Enable, Auto', () => {
    const { c, box } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-assist')
    touch(c, 'ut-assist-tab-comp')
    expect(box.s.assist.tab).toBe('Comp')
    touch(c, 'ut-assist-ch-1')
    expect(box.s.assist.comp[0]).toBe(true)
    touch(c, 'ut-assist-enable')
    expect(box.s.assist.compOn).toBe(true)
    touch(c, 'ut-assist-tab-fader')
    touch(c, 'ut-assist-ch-1')
    touch(c, 'ut-assist-ch-1')
    expect(box.s.assist.fader[0]).toBe(2)
    touch(c, 'ut-assist-enable')
    touch(c, 'ut-assist-auto')
    expect([box.s.assist.fOn, box.s.assist.fAuto]).toEqual([true, true])
  })

  it('SYSTEM: License Activation, Unit Mode (Split waits for Apply) and Log open', () => {
    const { c, box } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-system')
    touch(c, 'ut-system-2')
    touch(c, 'ut-unit-split')
    touch(c, 'ut-unit-mix')
    expect(box.s.setup.unitMode).toBe('Default')
    touch(c, 'ut-unit-apply')
    expect(box.s.setup).toMatchObject({ unitMode: 'Split', splitA: 36 })
    touch(c, 'ut-system-back')
    touch(c, 'ut-system-3')
    expect(c.querySelector('[data-log]')).not.toBeNull()
    touch(c, 'ut-system-back')
    touch(c, 'ut-system-1')
    touch(c, 'ut-system-qr')
    expect(c.querySelector('[data-qr]')).not.toBeNull()
  })

  it('SAVE/LOAD: Save writes a file to INTERNAL, Load brings its settings back, Delete removes it; USB shows no drive', () => {
    const { c, box } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-saveload')
    touch(c, 'ut-file-save')
    expect(box.s.files.map((f) => f.name)).toEqual(['DM7_001'])
    const fader = box.s.channels[0].fader
    fireEvent.click(c.querySelector('[data-key="on-l-1"]')!)
    const muted = box.s.channels[0].mute
    touch(c, 'ut-file-1')
    touch(c, 'ut-file-load')
    expect(box.s.channels[0].mute).toBe(!muted)
    expect(box.s.channels[0].fader).toBe(fader)
    expect(box.s.files).toHaveLength(1)
    touch(c, 'ut-file-delete') // the file still checked
    expect(box.s.files).toEqual([])
    touch(c, 'ut-file-vol-usb2')
    expect(c.querySelector('[data-file-nodrive]')).not.toBeNull()
  })

  it('LOUDNESS METER, SYSTEM and Manual pages open; Loudness shows Short-Term, Short-Term Max and Momentary Max', () => {
    const { c } = live()
    touch(c, 'ut-home')
    touch(c, 'ut-menu-loudness')
    expect(page(c)).toBe('loudness')
    expect([...c.querySelectorAll('[data-loud-value]')].map((e) => e.getAttribute('data-loud-value'))).toEqual(['Short-Term', 'Short-Term Max', 'Momentary Max'])
    // Target -23, Tolerance +1: the Short-Term may reach -22 (RM p.299); over it the value and its triangle turn red
    const over = () => c.querySelector('[data-loud-value="Short-Term"]')!.getAttribute('data-over')
    act(() => dm7Meters.setState({ loud: [-22.5, -22.5] }))
    expect([over(), c.querySelector('[data-loud-shortterm]')!.getAttribute('class')]).toEqual(['no', 'dm7-s-loudok'])
    act(() => dm7Meters.setState({ loud: [-21.5, -21.5] }))
    expect([over(), c.querySelector('[data-loud-shortterm]')!.getAttribute('class')]).toEqual(['yes', 'dm7-s-loudover'])
    touch(c, 'ut-loud-unit')
    expect(c.querySelector('[data-touch="ut-loud-unit"]')!.textContent).toBe('LU')
    touch(c, 'ut-home')
    touch(c, 'ut-menu-system')
    expect(page(c)).toBe('system')
    touch(c, 'ut-home')
    touch(c, 'ut-menu-manual')
    expect(page(c)).toBe('manual')
  })
})

// The METER screen (Reference Manual, Toolbar and METER screen; Yamaha DM7 training video #4 at 12:13: "press the
// little arrow on the right-side of the meter bridge").
describe('DM7 METER screen (Reference Manual, METER screen)', () => {
  it('the arrow on the meter bridge opens METER; a block of meters puts its channels on the left faders; ON turns a channel on/off', () => {
    const { c, box } = live()
    fireEvent.click(c.querySelector('[data-touch="sc-tool-meter"]')!)
    expect(box.s.ui.screen).toBe('meter')
    fireEvent.click(c.querySelector('[data-meter-block="ch25"]')!)
    expect(box.s.ui.bank).toBe(0)
    expect(box.s.ui.layerL).toBe(2)
    fireEvent.click(c.querySelector('[data-meter-block="ch73"]')!)
    expect(box.s.ui.layerL).toBe(6)
    fireEvent.click(c.querySelector('[data-meter-on="ch4"]')!)
    expect(box.s.channels[3].mute).toBe(true)
  })

  it('the scene box shows the current scene number and title', () => {
    const { c, box } = live()
    expect(c.querySelector('[data-scene-box]')!.textContent).toBe('')
    fireEvent.click(c.querySelector('[data-touch="ut-home"]')!)
    fireEvent.click(c.querySelector('[data-touch="ut-menu-scenes"]')!)
    fireEvent.click(c.querySelector('[data-touch="ut-scene-inc"]')!)
    fireEvent.click(c.querySelector('[data-touch="ut-scene-store"]')!)
    fireEvent.click(c.querySelector('[data-touch="kbd-OK"]') ?? c.querySelector('[data-screen-btn="kbd-OK"]')!)
    fireEvent.click(c.querySelector('[data-screen-btn="ask-ok"]')!)
    expect(box.s.ui.sceneCur).toBe(1)
    expect(c.querySelector('[data-scene-box]')!.textContent).toMatch(/^1\.00 /)
  })
})

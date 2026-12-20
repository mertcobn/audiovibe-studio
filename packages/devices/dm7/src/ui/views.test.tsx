// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DM7_JACKS } from '../layout'
import { createDm7State, type Dm7State } from '../model/state'
import { Dm7Front, faderY } from './Front'
import { Dm7Rear } from './Rear'

afterEach(cleanup)

describe('DM7 rear', () => {
  it('draws every cable jack once and reports clicks by id', () => {
    const onJack = vi.fn()
    const { container } = render(<Dm7Rear label="DM7" jacks={{}} onJack={onJack} />)
    const ids = [...container.querySelectorAll('[data-jack]')].map((e) => e.getAttribute('data-jack'))
    expect(ids.sort()).toEqual(DM7_JACKS.map((j) => j.id).sort())
    fireEvent.click(container.querySelector('[data-jack="IN5"]')!)
    expect(onJack).toHaveBeenCalledWith('IN5')
  })

  it('draws a plug in a plugged jack', () => {
    const { container } = render(<Dm7Rear label="DM7" jacks={{ OUT3: { plugged: true } }} />)
    expect(container.querySelector('[data-jack="OUT3"] .rio-plug, [data-jack="OUT3"] [class*="plug"]')).not.toBeNull()
  })
})

describe('DM7 top', () => {
  it('a SEL key selects its channel', () => {
    let state: Dm7State = createDm7State()
    const onStateChange = vi.fn((s: Dm7State) => (state = s))
    const { container } = render(<Dm7Front label="DM7" state={state} onStateChange={onStateChange} />)
    fireEvent.click(container.querySelector('[data-key="sel-c-3"]')!)
    expect(state.ui.selected).toBe(14) // centre bay shows CH 13-24
    fireEvent.click(container.querySelector('[data-key="sel-l-1"]')!)
    expect(state.ui.selected).toBe(0)
  })

  it('lights the selected channel SEL key', () => {
    const state = createDm7State()
    const { container } = render(<Dm7Front label="DM7" state={state} />)
    expect(container.querySelector('[data-key="sel-l-1"]')!.getAttribute('class')).toContain('is-on')
    expect(container.querySelector('[data-key="sel-l-2"]')!.getAttribute('class')).not.toContain('is-on')
  })

  const live = () => {
    const box: { s: Dm7State } = { s: createDm7State() }
    const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
    const r = render(view())
    return { box, c: r.container, key: (id: string) => fireEvent.click(r.container.querySelector(`[data-key="${id}"]`)!) }
  }

  it('ON mutes and CUE cues a channel', () => {
    const { box, key } = live()
    key('on-l-3')
    expect(box.s.channels[2].mute).toBe(true)
    key('cue-l-3')
    expect(box.s.ui.cue).toBe(2)
    key('cue-l-3')
    expect(box.s.ui.cue).toBe(-1)
  })

  it('CUE on the A, B, C, D strips lights its key and cues that output (LAST: one cue at a time)', () => {
    const { box, c, key } = live()
    const lit = (id: string) => c.querySelector(`[data-key="${id}"]`)!.getAttribute('class')!.includes('is-on')
    const outs = ['mix 1', 'mon', 'st', 'mono']
    for (let i = 0; i < 4; i++) {
      key(`cue-r-${i + 1}`)
      expect(box.s.ui.cueOut).toBe(outs[i])
      expect(box.s.ui.cue).toBe(-1)
      for (let j = 0; j < 4; j++) expect(lit(`cue-r-${j + 1}`)).toBe(i === j)
    }
    key('cue-l-3') // a channel cue takes over
    expect(box.s.ui.cue).toBe(2)
    expect(box.s.ui.cueOut).toBe('')
    expect(lit('cue-r-4')).toBe(false)
    key('cue-r-3')
    expect(box.s.ui.cue).toBe(-1)
    expect(lit('cue-l-3')).toBe(false)
    key('cue-r-3') // and off again
    expect(box.s.ui.cueOut).toBe('')
    expect(lit('cue-r-3')).toBe(false)
  })

  it('CUE on an OUT or DCA bank strip cues that MIX or DCA', () => {
    const { box, c, key } = live()
    fireEvent.click(c.querySelector('[data-key="bank-l-out"]')!)
    key('cue-l-2')
    expect(box.s.ui.cueOut).toBe('mix 2')
    expect(c.querySelector('[data-key="cue-l-2"]')!.getAttribute('class')).toContain('is-on')
  })

  it('a fader is held only by its cap: the slot takes no press, the cap follows from where it was taken', () => {
    const { box, c } = live()
    for (const id of ['l-1', 'c-1', 'r-1', 'r-4']) {
      const rail = c.querySelector(`[data-fader="${id}"] .dm7-hitbox`)!
      fireEvent.pointerDown(rail, { clientY: faderY(0), pointerId: 1, button: 0 })
      fireEvent.pointerMove(rail, { clientY: faderY(5), pointerId: 1 })
      fireEvent.pointerUp(rail, { pointerId: 1 })
    }
    expect(box.s.channels[0].fader).toBe(createDm7State().channels[0].fader)
    expect(box.s.mixes[0].fader).toBe(createDm7State().mixes[0].fader)
    // taken anywhere on the cap, it does not jump: a press and no move changes nothing
    const cap = c.querySelector('[data-fader-cap="r-3"]')!
    const st = box.s.stereo.fader
    fireEvent.pointerDown(cap, { clientY: faderY(st) + 15, pointerId: 2, button: 0 })
    fireEvent.pointerUp(cap, { pointerId: 2 })
    expect(box.s.stereo.fader).toBe(st)
    // the wheel moves it only over the cap
    fireEvent.wheel(c.querySelector('[data-fader="r-3"] .dm7-hitbox')!, { deltaY: -100 })
    expect(box.s.stereo.fader).toBe(st)
    fireEvent.wheel(c.querySelector('[data-fader-cap="r-3"]')!, { deltaY: -100 })
    expect(box.s.stereo.fader).toBeGreaterThan(st)
  })

  it('a fader moves with the mouse and a knob turns the gain', () => {
    const { box, c } = live()
    // the cap is at −∞; dragged from there to the 0 dB mark (jsdom: 1 px = 1 unit)
    const cap = () => c.querySelector('[data-fader-cap="l-1"]')!
    fireEvent.pointerDown(cap(), { clientY: faderY(-138), pointerId: 1, button: 0 })
    fireEvent.pointerMove(cap(), { clientY: faderY(0), pointerId: 1 })
    fireEvent.pointerUp(cap(), { pointerId: 1 })
    expect(box.s.channels[0].fader).toBeCloseTo(0, 0)
    const knob = c.querySelector('[data-knob="l-1"]')!
    const g = box.s.channels[0].gain
    fireEvent.wheel(knob, { deltaY: -100 })
    expect(box.s.channels[0].gain).toBe(g + 1)
  })

  it('USER DEFINED KEYS 3 brings CH 25-36 to the left bay; FADER BANK OUT shows the mixes', () => {
    const { box, key } = live()
    key('udk-l-3')
    key('sel-l-1')
    expect(box.s.ui.selected).toBe(24)
    key('bank-l-out')
    key('on-l-2')
    expect(box.s.mixes[1].mute).toBe(true)
  })
})

describe('DM7 centre screen menus', () => {
  const click = (c: HTMLElement, id: string) => fireEvent.click(c.querySelector(`[data-screen-btn="${id}"]`)!)

  it('menu button pulls down the menu bar; Monitor opens the MONITOR screen; × closes it', () => {
    let state: Dm7State = createDm7State()
    const { container, rerender } = render(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    const again = () => rerender(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    click(container, 'tool-menu')
    again()
    expect(container.querySelector('[data-screen-btn="menu-monitor"]')).not.toBeNull()
    click(container, 'menu-monitor')
    again()
    expect(container.querySelector('[data-screen="monitor"]')).not.toBeNull()
    click(container, 'screen-close')
    again()
    expect(container.querySelector('[data-screen]')).toBeNull()
  })

  it('PATCH: CH 1 Input A → OMNI 5 reaches the saved patch', () => {
    let state: Dm7State = createDm7State()
    const { container, rerender } = render(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    const again = () => rerender(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    click(container, 'tool-patch')
    again()
    expect(container.querySelector('[data-screen-btn="inA-1"]')!.textContent).toBe('OMNI 1')
    click(container, 'inA-1')
    again()
    click(container, 'port-OMNI 5')
    again()
    expect(state.patch.inputs[0]).toBe('OMNI 5')
    expect(container.querySelector('[data-screen-btn="inA-1"]')!.textContent).toBe('OMNI 5')
  })

  it('PATCH: Input B, In Sel and the Grid screen with its "Steal this patch?" question', () => {
    let state: Dm7State = createDm7State()
    const { container, rerender } = render(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    const again = () => rerender(<Dm7Front label="DM7" state={state} onStateChange={(s) => (state = s)} />)
    click(container, 'tool-patch')
    again()
    click(container, 'inB-1')
    again()
    click(container, 'port-OMNI 4')
    again()
    expect(state.patch.inputsB[0]).toBe('OMNI 4')
    click(container, 'insel-1')
    again()
    expect(state.patch.useB[0]).toBe(true)
    click(container, 'patch-grid')
    again()
    expect(container.querySelector('[data-patch-grid]')).not.toBeNull()
    fireEvent.click(container.querySelector('[data-grid-cell="2|OMNI 7"]')!)
    again()
    expect(container.querySelector('[data-steal]')).not.toBeNull()
    click(container, 'steal-ok')
    again()
    expect(state.patch.inputs[1]).toBe('OMNI 7')
    expect(container.querySelector('[data-steal]')).toBeNull()
  })
})

describe('DM7 touch screens are live', () => {
  const setup = () => {
    const box: { s: Dm7State } = { s: createDm7State() }
    const view = (): React.ReactElement => <Dm7Front label="DM7" state={box.s} onStateChange={(n) => { box.s = n; r.rerender(view()) }} />
    const r = render(view())
    const q = (id: string) => r.container.querySelector(`[data-touch="${id}"]`)!
    return { box, c: r.container, q, tap: (id: string) => fireEvent.click(q(id)) }
  }

  it('OVERVIEW shows each channel name and gain from the state', () => {
    const { box, q, tap } = setup()
    expect(q('ov-name-3').textContent).toContain('ch 3')
    tap('ov-gain-3')
    expect(box.s.ui.selected).toBe(2)
    expect(box.s.ui.tt).toBe('gain')
    fireEvent.wheel(document.querySelector('[data-knob="tt-l"]')!, { deltaY: -100 })
    expect(box.s.channels[2].gain).toBe(-5)
    expect(q('ov-gain-3').textContent).toContain('-5')
  })

  it('OVERVIEW +48V and Φ switch, Pan takes TOUCH AND TURN, the layer tabs move the bay', () => {
    const { box, tap } = setup()
    tap('ov-48v-2')
    expect(box.s.channels[1].phantom).toBe(true)
    tap('ov-phase-2')
    expect(box.s.channels[1].invert).toBe(true)
    tap('ov-pan-5')
    expect(box.s.ui).toMatchObject({ selected: 4, tt: 'pan' })
    tap('ov-layer-3')
    expect(box.s.ui.layerL).toBe(2)
  })

  it('OVERVIEW under FADER BANK OUT shows the mixes', () => {
    const { q, tap } = setup()
    fireEvent.click(document.querySelector('[data-key="bank-l-out"]')!)
    expect(q('ov-name-1').textContent).toContain('MIX 1')
    tap('ov-tile-1')
  })

  it('SELECTED CHANNEL VIEW follows the selected channel and edits it', () => {
    const { box, q, tap } = setup()
    fireEvent.click(document.querySelector('[data-key="sel-c-2"]')!)
    expect(q('sc-name').textContent).toContain('ch14')
    tap('sc-hpf')
    expect(box.s.channels[13].hpf.on).toBe(true)
    tap('sc-eq')
    expect(box.s.channels[13].eq.on).toBe(false)
    tap('sc-dyn1')
    expect(box.s.channels[13].dyn1.on).toBe(true)
    tap('sc-b2-g')
    expect(box.s.ui.tt).toBe('eq1g')
    tap('sc-send-2')
    expect(box.s.ui.tt).toBe('send4')
    tap('sc-tile-4')
    expect(box.s.ui.selected).toBe(15)
  })

  it('the channel name opens the keyboard and renames the channel', () => {
    const { box, tap } = setup()
    tap('sc-name')
    expect(box.s.ui.kbdOn).toBe(true)
    for (let k = 0; k < 4; k++) tap('kbd-BS')
    ;['K', 'I', 'C', 'K'].forEach((k) => tap(`kbd-${k}`))
    tap('kbd-OK')
    expect(box.s.channels[0].name).toBe('KICK')
  })

  it('utility screen: bank tabs and USER DEFINED KEYS work', () => {
    const { box, q, tap } = setup()
    expect(q('ut-key-1').textContent).toContain('MIX 1')
    tap('ut-key-3')
    expect(box.s.ui.sof).toBe(2)
    tap('ut-bank-1')
    expect(q('ut-key-1').textContent).toContain('MUTE')
    tap('ut-key-1')
    expect(box.s.muteGroups[0]).toBe(true)
    tap('ut-sel-pan')
    expect(box.s.ui.tt).toBe('pan')
  })
})

describe('DM7 screen meters', () => {
  it('a channel meter lights from the engine levels', async () => {
    const { dm7Meters } = await import('../meters')
    const { act } = await import('@testing-library/react')
    const { container } = render(<Dm7Front label="DM7" state={createDm7State()} />)
    const lit = () => container.querySelectorAll('[data-touch="ov-tile-1"] .dm7-s-meterlit').length
    expect(lit()).toBe(0)
    act(() => dm7Meters.setState({ ...dm7Meters.getState(), stripIn: [-10] }))
    expect(lit()).toBe(1)
  })
})

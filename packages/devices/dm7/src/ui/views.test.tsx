// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DM7_JACKS } from '../layout'
import { createDm7State, type Dm7State } from '../model/state'
import { Dm7Front } from './Front'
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

  it('a fader moves with the mouse and a knob turns the gain', () => {
    const { box, c } = live()
    const fader = c.querySelector('[data-fader="l-1"]')!
    fireEvent.pointerDown(fader, { clientY: 733.5, pointerId: 1 }) // the 0 dB mark (jsdom: 1 px = 1 unit)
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
})

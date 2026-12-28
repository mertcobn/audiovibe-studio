import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRio3224D2State, Rio3224D2View, type RioJack, type Rio3224D2State } from './device'

afterEach(cleanup)

const jack = (id: string) => document.querySelector(`[data-jack="${id}"]`) as Element
const led = (id: string) => document.querySelector(`[data-led="${id}"]`)!.getAttribute('data-on')
const svg = () => document.querySelector('svg.riod2-front') as SVGSVGElement
const key = (k: string) => {
  fireEvent.keyDown(svg(), { key: k })
  fireEvent.keyUp(svg(), { key: k })
}
const displayText = () => document.querySelector('[data-display]')!.textContent ?? ''

describe('Rio3224D2View', () => {
  it('calls onJack with the jack id, an AES/EBU connector by its first channel', () => {
    const onJack = vi.fn()
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} onJack={onJack} />)
    fireEvent.click(jack('IN5'))
    fireEvent.click(jack('OUT12'))
    fireEvent.click(jack('OUT17'))
    expect(onJack.mock.calls).toEqual([['IN5'], ['OUT12'], ['OUT17']])
    fireEvent.mouseEnter(jack('OUT17'))
    expect(screen.getByText('AES/EBU 17-18')).toBeTruthy()
  })

  it('draws a plug on every plugged jack, without names', () => {
    const jacks: Record<string, RioJack> = {}
    for (let i = 1; i <= 26; i++) jacks[`IN${i}`] = { plugged: true, to: `Src ${i}` }
    jacks.OUT3 = { plugged: true, to: 'IEM 1 L' }
    const { container } = render(<Rio3224D2View label="Sahne Rio" jacks={jacks} />)
    expect(container.querySelectorAll('[data-plug]')).toHaveLength(27)
    expect(screen.queryByText('Src 1')).toBeNull()
  })

  it('the METER screen keeps its columns left of the status bar (nothing drawn over it)', () => {
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} />)
    const meters = [...document.querySelectorAll('[data-meter] rect')]
    expect(meters.length).toBeGreaterThan(0)
    for (const r of meters) expect(Number(r.getAttribute('x')) + Number(r.getAttribute('width'))).toBeLessThan(652)
  })

  it('marks the selected jack', () => {
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} selected="IN7" />)
    expect(jack('IN7').getAttribute('data-selected')).toBe('true')
    expect(jack('IN8').getAttribute('data-selected')).toBe('false')
  })

  it('lights SIG and PEAK from the levels, +48V from the device state', () => {
    const st = createRio3224D2State()
    st.ha[3].phantom = true
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} state={st} levels={{ IN1: -20, IN2: -1, IN3: -60, OUT1: -10, OUT17: -10 }} />)
    expect([led('IN1-SIG'), led('IN1-PEAK'), led('IN2-PEAK'), led('IN3-SIG')]).toEqual(['true', 'false', 'true', 'false'])
    expect([led('IN4-48V'), led('IN1-48V')]).toEqual(['true', 'false'])
    expect([led('OUT1-SIG'), led('OUT2-SIG'), led('OUT17-SIG'), led('OUT18-SIG')]).toEqual(['true', 'false', 'true', 'false'])
    expect([led('POWER-A'), led('POWER-B')]).toEqual(['true', 'true'])
  })

  it('is dark when the power is off', () => {
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} state={{ ...createRio3224D2State(), power: false }} levels={{ IN1: -1 }} />)
    const lit = [...document.querySelectorAll('[data-led][data-on="true"]')].map((e) => e.getAttribute('data-led'))
    expect(lit.filter((l) => !/^(PRIMARY|SECONDARY)/.test(l!))).toEqual([])
    expect(displayText()).toBe('')
  })

  it('changes menus with DEC+INC (the MENU label) and gain with the encoder', () => {
    const onStateChange = vi.fn<(s: Rio3224D2State) => void>()
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} onStateChange={onStateChange} />)
    const menu = document.querySelector('[data-control="menu"]')!
    fireEvent.pointerDown(menu)
    fireEvent.pointerUp(menu)
    // GAIN screen: the inputs' gains, -6 dB from the factory
    expect(displayText()).toContain('-6')
    for (let i = 0; i < 4; i++) fireEvent.keyDown(svg(), { key: 'ArrowUp' })
    expect(onStateChange).toHaveBeenCalled()
    expect(onStateChange.mock.lastCall![0].ha[0].gain).toBe(-2)
    expect(displayText()).toContain('-2')
  })

  it('switches +48V of an input with the encoder and its push, and lights its LED', () => {
    vi.useFakeTimers()
    const onStateChange = vi.fn<(s: Rio3224D2State) => void>()
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} onStateChange={onStateChange} />)
    const menu = document.querySelector('[data-control="menu"]')!
    for (let i = 0; i < 2; i++) {
      fireEvent.pointerDown(menu)
      fireEvent.pointerUp(menu)
    }
    key('ArrowRight') // input 2 (its LEDs light for a moment to show which jack it is)
    fireEvent.keyDown(svg(), { key: 'ArrowUp' }) // ON is pending (flashes) until the encoder is pushed
    expect(onStateChange).not.toHaveBeenCalled()
    key('Enter')
    expect(onStateChange.mock.lastCall![0].ha[1].phantom).toBe(true)
    act(() => void vi.advanceTimersByTime(1500))
    expect([led('IN2-48V'), led('IN1-48V')]).toEqual(['true', 'false'])
    // +48V MASTER off: the LED flashes
    fireEvent.click(document.querySelector('[data-control="master48v"]')!)
    const seen = new Set<string | null>()
    for (let i = 0; i < 6; i++) {
      act(() => void vi.advanceTimersByTime(200))
      seen.add(led('IN2-48V'))
    }
    vi.useRealTimers()
    expect(seen).toEqual(new Set(['true', 'false']))
  })

  it('turns off and on with the power switch', () => {
    render(<Rio3224D2View label="Sahne Rio" jacks={{}} />)
    const power = document.querySelector('[data-control="power"]')!
    fireEvent.click(power)
    expect(led('POWER-A')).toBe('false')
    fireEvent.click(power)
    expect(led('POWER-A')).toBe('true')
  })

  it('shows MUTE after a REFRESH start until a mixer syncs, then HA READ ONLY (OM p.18, p.20)', () => {
    const { rerender } = render(<Rio3224D2View label="Sahne Rio" jacks={{}} state={createRio3224D2State()} />)
    expect(document.querySelector('[data-icon="mute"]')).not.toBeNull()
    expect(document.querySelector('[data-icon="daisy-chain"]')).toBeNull()
    rerender(<Rio3224D2View label="Sahne Rio" jacks={{}} state={createRio3224D2State()} synced />)
    expect(document.querySelector('[data-icon="mute"]')).toBeNull()
    expect(document.querySelector('[data-icon="daisy-chain"]')).not.toBeNull()
    expect(document.querySelector('[data-icon="ha-read-only"]')?.textContent).toBe('RO') // OM p.20
  })

  it('Shift + click keeps a button held: power on with both held is FACTORY PRESET, three held lock the panel (OM p.24)', () => {
    vi.useFakeTimers()
    try {
      const d = createRio3224D2State()
      d.ha[0].gain = 30
      d.power = false
      let state: Rio3224D2State = d
      const onStateChange = (s: Rio3224D2State) => (state = s)
      const ctl = (id: string) => document.querySelector(`[data-control="${id}"]`) as Element
      const shiftClick = (id: string) => {
        fireEvent.pointerDown(ctl(id), { shiftKey: true })
        fireEvent.pointerUp(ctl(id), { shiftKey: true })
      }
      const { rerender } = render(<Rio3224D2View label="R" jacks={{}} state={state} onStateChange={onStateChange} />)
      shiftClick('dec')
      shiftClick('inc')
      expect(ctl('dec').getAttribute('data-latched')).toBe('true')
      fireEvent.click(ctl('power'))
      rerender(<Rio3224D2View label="R" jacks={{}} state={state} onStateChange={onStateChange} />)
      expect(state.power).toBe(true)
      expect(state.ha[0].gain).toBe(-6)
      shiftClick('encoder')
      act(() => vi.advanceTimersByTime(3500))
      rerender(<Rio3224D2View label="R" jacks={{}} state={state} onStateChange={onStateChange} />)
      expect(state.panelLock).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRio3224D3State, Rio3224D3View, type RioJack, type Rio3224D3State } from './device'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const jack = (id: string) => document.querySelector(`[data-jack="${id}"]`) as Element
const led = (id: string) => document.querySelector(`[data-led="${id}"]`)!.getAttribute('data-on')
const svg = () => document.querySelector('svg.riod3-front') as SVGSVGElement
const key = (k: string) => {
  fireEvent.keyDown(svg(), { key: k })
  fireEvent.keyUp(svg(), { key: k })
}
const lcd = () => document.querySelector('[data-display]')!.textContent ?? ''
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('Rio3224D3View', () => {
  it('calls onJack with the jack id, an AES/EBU connector by its first channel', () => {
    const onJack = vi.fn()
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} onJack={onJack} />)
    fireEvent.click(jack('IN5'))
    fireEvent.click(jack('OUT12'))
    fireEvent.click(jack('OUT17'))
    expect(onJack.mock.calls).toEqual([['IN5'], ['OUT12'], ['OUT17']])
    fireEvent.mouseEnter(jack('OUT17'))
    expect(screen.getByText('AES/EBU 17-18')).toBeTruthy()
  })

  it('draws a plug on every plugged jack, without names, and marks the selected jack', () => {
    const jacks: Record<string, RioJack> = {}
    for (let i = 1; i <= 26; i++) jacks[`IN${i}`] = { plugged: true, to: `Src ${i}` }
    jacks.OUT3 = { plugged: true, to: 'IEM 1 L' }
    const { container } = render(<Rio3224D3View label="Sahne Rio" jacks={jacks} selected="IN7" />)
    expect(container.querySelectorAll('[data-plug]')).toHaveLength(27)
    expect(screen.queryByText('Src 1')).toBeNull()
    expect(jack('IN7').getAttribute('data-selected')).toBe('true')
    expect(jack('IN8').getAttribute('data-selected')).toBe('false')
  })

  it('lights SIG and PEAK from the levels, +48V from the device state', () => {
    const st = { ...createRio3224D3State(), active48v: true }
    st.ha[3].phantom = true
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} state={st} levels={{ IN1: -20, IN2: -1, IN3: -60, OUT1: -10, OUT17: -10 }} />)
    expect([led('IN1-SIG'), led('IN1-PEAK'), led('IN2-PEAK'), led('IN3-SIG')]).toEqual(['true', 'false', 'true', 'false'])
    expect([led('IN4-48V'), led('IN1-48V')]).toEqual(['true', 'false'])
    expect([led('OUT1-SIG'), led('OUT2-SIG'), led('OUT17-SIG'), led('OUT18-SIG')]).toEqual(['true', 'false', 'true', 'false'])
    expect([led('POWER-A'), led('POWER-B'), led('SYSTEM-GREEN'), led('COLOR-BAR')]).toEqual(['true', 'true', 'true', 'true'])
  })

  it('flashes +48V while [+48V ACTIVE] is OFF (the factory setting)', () => {
    const st = createRio3224D3State()
    st.ha[1].phantom = true
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} state={st} />)
    const seen = new Set<string | null>()
    for (let i = 0; i < 6; i++) {
      tick(200)
      seen.add(led('IN2-48V'))
    }
    expect(seen).toEqual(new Set(['true', 'false']))
  })

  it('shows the home screen: UNIT ID and the start of the device label', () => {
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} />)
    expect(lcd()).toContain('Y001')
    expect(lcd()).toContain('Yamaha-Rio')
  })

  it('edits an input from METER IN with the keys and the encoder', () => {
    const onStateChange = vi.fn<(s: Rio3224D3State) => void>()
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} onStateChange={onStateChange} />)
    fireEvent.pointerDown(document.querySelector('[data-control="phones-meter"]')!)
    fireEvent.pointerUp(document.querySelector('[data-control="phones-meter"]')!)
    expect(lcd()).toContain('PHONES')
    key('p')
    expect(lcd()).toContain('METER IN1-8')
    key('ArrowRight')
    key('Enter')
    expect(lcd()).toContain('CH 2')
    for (let i = 0; i < 4; i++) fireEvent.keyDown(svg(), { key: 'ArrowUp' })
    expect(onStateChange.mock.lastCall![0].ha[1].gain).toBe(-2)
    expect(lcd()).toContain('-2')
  })

  it('opens Contrast/Brightness when MENU/HOME is held, and locks the panel with MENU/HOME + Back for 3 s', () => {
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} />)
    fireEvent.keyDown(svg(), { key: 'm' })
    tick(1200)
    expect(lcd()).toContain('CONT/BRIGHT')
    fireEvent.keyUp(svg(), { key: 'm' })
    expect(lcd()).not.toContain('CONT/BRIGHT')
    fireEvent.keyDown(svg(), { key: 'm' })
    fireEvent.keyDown(svg(), { key: 'Backspace' })
    tick(3200)
    fireEvent.keyUp(svg(), { key: 'm' })
    fireEvent.keyUp(svg(), { key: 'Backspace' })
    expect(lcd()).toContain('LOCKED')
  })

  it('keeps a key held with Shift + click (a mouse has one pointer)', () => {
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} />)
    const mh = document.querySelector('[data-control="menu-home"]')!
    const bk = document.querySelector('[data-control="back"]')!
    fireEvent.pointerDown(mh, { shiftKey: true })
    fireEvent.pointerUp(mh)
    fireEvent.pointerDown(bk)
    tick(3200)
    fireEvent.pointerUp(bk)
    fireEvent.pointerDown(mh)
    expect(lcd()).toContain('LOCKED')
  })

  it('turns off and on with the power switch; the LCD starts after a moment', () => {
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} />)
    const power = document.querySelector('[data-control="power"]')!
    fireEvent.click(power)
    expect(led('POWER-A')).toBe('false')
    expect(lcd()).toBe('')
    fireEvent.click(power)
    expect(led('POWER-A')).toBe('true')
    tick(3500)
    expect(lcd()).toContain('Y001')
  })

  it('turns the PHONES level knob with the wheel', () => {
    const onStateChange = vi.fn<(s: Rio3224D3State) => void>()
    render(<Rio3224D3View label="Sahne Rio" jacks={{}} onStateChange={onStateChange} />)
    fireEvent.wheel(document.querySelector('[data-control="phones-level"]')!, { deltaY: -100 })
    expect(onStateChange.mock.lastCall![0].phonesLevel).toBe(3.5)
  })

  it('waits muted for the console in REFRESH with MUTE: MUTE icon and orange SYNC until synced (RM p.29)', () => {
    const { rerender } = render(<Rio3224D3View label="R" jacks={{}} state={createRio3224D3State()} synced={false} />)
    expect(document.querySelector('[data-led="SYNC-ORANGE"]')?.getAttribute('data-on')).toBe('true')
    rerender(<Rio3224D3View label="R" jacks={{}} state={createRio3224D3State()} synced />)
    act(() => vi.advanceTimersByTime(30_000))
    expect(document.querySelector('[data-led="SYNC-ORANGE"]')?.getAttribute('data-on')).toBe('false')
  })

  it('shows SYNCHRONIZING WITH CONSOLE OR CONTROLLER while it waits muted, and the home screen once synced (RM p.29, p.36)', () => {
    const { rerender } = render(<Rio3224D3View label="R" jacks={{}} state={createRio3224D3State()} synced={false} />)
    expect(document.body.textContent).toContain('SYNCHRONIZING')
    rerender(<Rio3224D3View label="R" jacks={{}} state={createRio3224D3State()} synced />)
    act(() => vi.advanceTimersByTime(30_000))
    expect(document.body.textContent).not.toContain('SYNCHRONIZING')
  })
})

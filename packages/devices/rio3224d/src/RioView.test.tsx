import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRio3224DState, RioView, type Rio3224DState, type RioJack } from './device'
import { nextUnitId } from './ui/FrontPanel'

afterEach(cleanup)

const jack = (id: string) => document.querySelector(`[data-jack="${id}"]`) as Element

describe('RioView', () => {
  it('calls onJack with the jack id', () => {
    const onJack = vi.fn()
    render(<RioView label="Sahne Rio" jacks={{}} onJack={onJack} />)
    fireEvent.click(jack('IN5'))
    fireEvent.click(jack('OUT12'))
    expect(onJack.mock.calls).toEqual([['IN5'], ['OUT12']])
  })

  it('calls onJack once for an AES/EBU connector of two channels, and names it on hover', () => {
    const onJack = vi.fn()
    render(<RioView label="Sahne Rio" jacks={{}} onJack={onJack} />)
    fireEvent.click(jack('OUT17'))
    expect(onJack.mock.calls).toEqual([['OUT17']])
    fireEvent.mouseEnter(jack('OUT17'))
    expect(screen.getByText('AES/EBU 17-18')).toBeTruthy()
  })

  it('names a jack on hover', () => {
    render(<RioView label="Sahne Rio" jacks={{}} />)
    expect(screen.queryByText('INPUT 5')).toBeNull()
    fireEvent.mouseEnter(jack('IN5'))
    expect(screen.getByText('INPUT 5')).toBeTruthy()
  })

  it('draws a plug on every plugged jack, without writing the far end name', () => {
    const jacks: Record<string, RioJack> = {}
    for (let i = 1; i <= 26; i++) jacks[`IN${i}`] = { plugged: true, to: `Src ${i}` }
    jacks.OUT3 = { plugged: true, to: 'IEM 1 L' }
    jacks.OUT4 = { plugged: false, to: 'ignored' }
    const { container } = render(<RioView label="Sahne Rio" jacks={jacks} />)
    expect(container.querySelectorAll('[data-plug]')).toHaveLength(27)
    // Mert, 8 Aralık 2026: a real Rio carries no channel names; the user keeps track of them.
    expect(screen.queryByText('Src 1')).toBeNull()
    expect(screen.queryByText('IEM 1 L')).toBeNull()
  })

  it('marks the selected jack', () => {
    render(<RioView label="Sahne Rio" jacks={{}} selected="IN7" />)
    expect(jack('IN7').getAttribute('data-selected')).toBe('true')
    expect(jack('IN8').getAttribute('data-selected')).toBe('false')
  })

  it('lights SIG, PEAK and +48V only from the given levels and the head amps\' +48V', () => {
    const state = createRio3224DState()
    state.ha[3].phantom = true
    render(<RioView label="Sahne Rio" jacks={{}} levels={{ IN1: -20, IN2: -1, IN3: -60, OUT1: -10, OUT17: -10 }} state={state} />)
    const on = (id: string) => document.querySelector(`[data-led="${id}"]`)!.getAttribute('data-on')
    expect([on('IN1-SIG'), on('IN1-PEAK'), on('IN2-SIG'), on('IN2-PEAK'), on('IN3-SIG')]).toEqual(['true', 'false', 'true', 'true', 'false'])
    expect([on('IN4-48V'), on('IN1-48V')]).toEqual(['true', 'false'])
    expect([on('OUT1-SIG'), on('OUT2-SIG'), on('OUT17-SIG'), on('OUT18-SIG')]).toEqual(['true', 'false', 'true', 'false'])
  })

  it('has no LED lit when no levels are given', () => {
    render(<RioView label="Sahne Rio" jacks={{}} />)
    const lit = [...document.querySelectorAll('[data-led][data-on="true"]')].map((e) => e.getAttribute('data-led'))
    expect(lit.filter((l) => /^(IN|OUT)\d/.test(l!))).toEqual([])
  })

  const led = (id: string) => document.querySelector(`[data-led="${id}"]`)!.getAttribute('data-on')
  const control = (id: string) => document.querySelector(`[data-control="${id}"]`) as Element

  it('its switches flip and report the new settings: POWER, +48V MASTER, DIP, UNIT ID', () => {
    const changes: Rio3224DState[] = []
    render(<RioView label="Sahne Rio" jacks={{}} onStateChange={(s) => changes.push(s)} />)
    fireEvent.click(control('master48v'))
    expect(control('master48v').getAttribute('data-on')).toBe('false')
    fireEvent.click(control('dip3'))
    expect(control('dip3').getAttribute('data-on')).toBe('true')
    fireEvent.click(control('unitId'))
    expect(control('unitId').getAttribute('data-value')).toBe('2')
    fireEvent.click(control('power'))
    expect(led('POWER')).toBe('false')
    expect(changes.map((c) => [c.master48v, c.dip[2], c.unitId, c.power])).toEqual([
      [false, false, 1, true],
      [false, true, 1, true],
      [false, true, 2, true],
      [false, true, 2, false],
    ])
  })

  it('+48V MASTER off or the unit off: no +48V LED and, off, no signal LED', () => {
    const state = createRio3224DState()
    state.ha[0].phantom = true
    const { rerender } = render(<RioView label="Sahne Rio" jacks={{}} state={{ ...state, master48v: false }} levels={{ IN1: -10 }} />)
    expect([led('IN1-48V'), led('IN1-SIG')]).toEqual(['false', 'true'])
    rerender(<RioView label="Sahne Rio" jacks={{}} state={{ ...state, power: false }} levels={{ IN1: -10 }} />)
    expect([led('IN1-48V'), led('IN1-SIG'), led('SYSTEM-GREEN')]).toEqual(['false', 'false', 'false'])
  })

  it('UNIT ID turns 1…F and round to 1', () => {
    expect([nextUnitId(1), nextUnitId(9), nextUnitId(15), nextUnitId(17)]).toEqual([2, 10, 1, 2])
  })
})

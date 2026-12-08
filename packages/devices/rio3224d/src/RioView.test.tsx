import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RioView, type RioJack } from './device'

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

  it('does not call onJack on an AES/EBU connector, but still names it on hover', () => {
    const onJack = vi.fn()
    render(<RioView label="Sahne Rio" jacks={{}} onJack={onJack} />)
    fireEvent.click(jack('OUT17'))
    expect(onJack).not.toHaveBeenCalled()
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

  it('lights SIG, PEAK and +48V only from the given levels and phantom', () => {
    render(<RioView label="Sahne Rio" jacks={{}} levels={{ IN1: -20, IN2: -1, IN3: -60, OUT1: -10, OUT17: -10 }} phantom={{ IN4: true }} />)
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
})
